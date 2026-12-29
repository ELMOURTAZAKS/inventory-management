"""Offline promotion tests; never contact GitHub or merge a real PR."""
import copy
import os
import unittest
from unittest.mock import patch

from promote import PromotionError, promote


REPO = "example/inventory"
SHA = "a" * 40
BASE = "b" * 40
MERGE = "c" * 40
APP = 42


class FakeGitHub:
    def __init__(self):
        self.head = SHA
        self.ahead = 1
        self.pr_created = False
        self.merge_calls = []
        self.pr = {
            "number": 12, "state": "open", "draft": False, "auto_merge": None,
            "head": {"ref": "develop", "sha": SHA, "repo": {"full_name": REPO}},
            "base": {"ref": "main", "sha": BASE, "repo": {"full_name": REPO}},
            "mergeable": True, "merge_commit_sha": MERGE,
        }
        self.protection = {
            "enforce_admins": {"enabled": True},
            "required_pull_request_reviews": {"required_approving_review_count": 0},
            "required_status_checks": {
                "checks": [{"context": "Main PR validation", "app_id": APP}],
            },
        }
        self.checks = [{
            "name": "Main PR validation", "head_sha": MERGE, "id": 1,
            "app": {"slug": "github-actions", "id": APP},
            "status": "completed", "conclusion": "success",
        }]
        self.head_checks = []

    def __call__(self, path, method="GET", body=None):
        path = path.removeprefix(f"repos/{REPO}/")
        if path == "branches/develop":
            return {"commit": {"sha": self.head}}
        if path == f"compare/main...{SHA}":
            return {"ahead_by": self.ahead}
        if path == "branches/main/protection":
            return copy.deepcopy(self.protection)
        if path == "pulls?state=open&base=main&head=example:develop":
            return [copy.deepcopy(self.pr)] if self.pr_created else []
        if path == "pulls" and method == "POST":
            assert body["head"] == "develop" and body["base"] == "main"
            self.pr_created = True
            return copy.deepcopy(self.pr)
        if path == "pulls/12":
            return copy.deepcopy(self.pr)
        if path.startswith(f"commits/{MERGE}/check-runs?"):
            return {"check_runs": copy.deepcopy(self.checks)}
        if path.startswith(f"commits/{SHA}/check-runs?"):
            return {"check_runs": copy.deepcopy(self.head_checks)}
        if path == "pulls/12/merge" and method == "PUT":
            self.merge_calls.append(body)
            return {"merged": True, "sha": "d" * 40}
        raise AssertionError(f"Unexpected API request: {method} {path}")


class PromotionTests(unittest.TestCase):
    def setUp(self):
        self.github = FakeGitHub()
        summary = patch.dict(os.environ, {"GITHUB_STEP_SUMMARY": ""})
        summary.start()
        self.addCleanup(summary.stop)

    def run_promotion(self, sleep=lambda _: None):
        promote(REPO, SHA, api=self.github, sleep=sleep, attempts=3)

    def test_create_and_merge_exact_head(self):
        self.run_promotion()
        self.assertTrue(self.github.pr_created)
        self.assertEqual(len(self.github.merge_calls), 1)
        self.assertEqual(self.github.merge_calls[0]["sha"], SHA)
        self.assertEqual(self.github.merge_calls[0]["merge_method"], "merge")

    def test_reuse_existing_pr(self):
        self.github.pr_created = True
        self.run_promotion()
        self.assertEqual(len(self.github.merge_calls), 1)

    def test_outdated_ci_skips_pr(self):
        self.github.head = "e" * 40
        self.run_promotion()
        self.assertFalse(self.github.pr_created)
        self.assertFalse(self.github.merge_calls)

    def test_already_in_main_skips_pr(self):
        self.github.ahead = 0
        self.run_promotion()
        self.assertFalse(self.github.pr_created)
        self.assertFalse(self.github.merge_calls)

    def test_failed_pr_check_blocks_merge(self):
        self.github.checks[0]["conclusion"] = "failure"
        with self.assertRaisesRegex(PromotionError, "did not pass"):
            self.run_promotion()
        self.assertFalse(self.github.merge_calls)

    def test_missing_pr_check_blocks_merge(self):
        self.github.checks = []
        with self.assertRaisesRegex(PromotionError, "Timed out"):
            self.run_promotion()
        self.assertFalse(self.github.merge_calls)

    def test_wrong_check_commit_or_app_blocks_merge(self):
        for field, value in [
            ("head_sha", SHA), ("app", {"id": 99, "slug": "unknown"}),
        ]:
            with self.subTest(field=field):
                original = self.github.checks[0][field]
                self.github.checks[0][field] = value
                with self.assertRaisesRegex(PromotionError, "Timed out"):
                    self.run_promotion()
                self.github.checks[0][field] = original
        self.assertFalse(self.github.merge_calls)

    def test_pending_check_then_success(self):
        self.github.checks[0]["status"] = "in_progress"
        self.run_promotion(sleep=lambda _: self.github.checks[0].update(status="completed"))
        self.assertEqual(len(self.github.merge_calls), 1)

    def test_pr_check_attached_to_head_requires_matching_pr_and_base(self):
        check = self.github.checks.pop()
        check["head_sha"] = SHA
        self.github.head_checks.append(check)
        with self.assertRaisesRegex(PromotionError, "Timed out"):
            self.run_promotion()
        check["pull_requests"] = [{
            "number": 12, "head": {"sha": SHA}, "base": {"sha": "e" * 40},
        }]
        with self.assertRaisesRegex(PromotionError, "Timed out"):
            self.run_promotion()
        check["pull_requests"][0]["base"]["sha"] = BASE
        self.run_promotion()
        self.assertEqual(len(self.github.merge_calls), 1)

    def test_new_develop_push_stops_old_promotion(self):
        self.github.checks[0]["status"] = "in_progress"
        self.run_promotion(sleep=lambda _: setattr(self.github, "head", "e" * 40))
        self.assertFalse(self.github.merge_calls)

    def test_conflict_blocks_merge(self):
        self.github.pr["mergeable"] = False
        with self.assertRaisesRegex(PromotionError, "Merge conflicts"):
            self.run_promotion()
        self.assertFalse(self.github.merge_calls)

    def test_admin_bypass_blocks_promotion(self):
        self.github.protection["enforce_admins"]["enabled"] = False
        with self.assertRaisesRegex(PromotionError, "branch protection"):
            self.run_promotion()
        self.assertFalse(self.github.pr_created)

    def test_missing_required_pr_check_blocks_promotion(self):
        self.github.protection["required_status_checks"]["checks"] = []
        with self.assertRaisesRegex(PromotionError, "branch protection"):
            self.run_promotion()
        self.assertFalse(self.github.pr_created)

    def test_draft_or_native_auto_merge_blocks_promotion(self):
        for field, value in [("draft", True), ("auto_merge", {"enabled": True})]:
            with self.subTest(field=field):
                self.github.pr[field] = value
                with self.assertRaisesRegex(PromotionError, "draft or native auto-merge"):
                    self.run_promotion()
                self.github.pr[field] = False
        self.assertFalse(self.github.merge_calls)


if __name__ == "__main__":
    unittest.main()
