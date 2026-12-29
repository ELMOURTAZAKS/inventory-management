"""Promote a tested develop SHA using GitHub's normal protected PR merge API.

Only run from the default branch after a successful develop push CI run.
No checkout, execution, or artifacts from the candidate are needed here.
"""

import json
import os
import re
import subprocess
import time


PR_CHECK = "Main PR validation"


class PromotionError(RuntimeError):
    pass


def github_api(path, method="GET", body=None):
    command = ["gh", "api", "--method", method, path]
    if body is not None:
        command += ["--input", "-"]
    result = subprocess.run(
        command, input=json.dumps(body) if body is not None else None,
        text=True, capture_output=True, check=False,
    )
    if result.returncode:
        raise PromotionError(f"GitHub API {method} {path} failed: {result.stderr.strip()}")
    return json.loads(result.stdout)


def required_check_source(protection):
    """Require classic main protection including a GitHub-sourced PR check."""
    checks = protection.get("required_status_checks") or {}
    review = protection.get("required_pull_request_reviews")
    sources = [
        check.get("app_id") for check in checks.get("checks", [])
        if check.get("context") == PR_CHECK
    ]
    if (
        not protection.get("enforce_admins", {}).get("enabled")
        or review is None
        or review.get("required_approving_review_count") != 0
        or not sources
        or not isinstance(sources[0], int)
        or sources[0] <= 0
    ):
        raise PromotionError(
            "Configure classic main branch protection: required PR with 0 approvals, "
            "required Main PR validation check from GitHub Actions, and no admin bypass."
        )
    return sources[0]


def promote(repo, sha, api=github_api, sleep=time.sleep, attempts=120):
    if not re.fullmatch(r"[0-9a-f]{40}", sha):
        raise PromotionError("Invalid or missing tested commit SHA.")
    if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repo):
        raise PromotionError("Invalid repository.")
    root = f"repos/{repo}"
    owner = repo.split("/")[0]

    def get(path):
        return api(f"{root}/{path}")

    def current():
        return get("branches/develop")["commit"]["sha"] == sha

    def report(message):
        print(message, flush=True)
        if os.environ.get("GITHUB_STEP_SUMMARY"):
            with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as summary:
                summary.write(message + "\n\n")

    if not current():
        report("Skipping outdated develop CI result; wait for the latest push.")
        return
    if get(f"compare/main...{sha}")["ahead_by"] == 0:
        report("The validated commit is already included in main; no promotion needed.")
        return
    app_id = required_check_source(get("branches/main/protection"))
    prs = get(f"pulls?state=open&base=main&head={owner}:develop")
    if len(prs) > 1:
        raise PromotionError("More than one matching PR; resolve manually.")
    pr = prs[0] if prs else api(
        f"{root}/pulls", "POST",
        {
            "title": "Promote develop to main",
            "head": "develop",
            "base": "main",
            "body": "Automatically opened after successful develop CI. "
                    "Promotion waits for the PR's own CI before merging.",
        },
    )
    number = pr["number"]
    report(f"Promotion PR: https://github.com/{repo}/pull/{number}")

    def validate_pr(pr):
        if (
            pr.get("head", {}).get("repo", {}).get("full_name", "").lower() != repo.lower()
            or pr["head"]["ref"] != "develop"
            or pr["base"]["ref"] != "main"
            or pr["base"]["repo"]["full_name"].lower() != repo.lower()
        ):
            raise PromotionError("Unexpected PR source or destination.")
        if pr.get("draft") or pr.get("auto_merge"):
            raise PromotionError("PR is draft or native auto-merge is enabled; resolve manually.")
        return pr["head"]["sha"] == sha

    # Poll PR validation, not regular develop push status checks. GitHub
    # can associate PR check runs with either the test merge or head SHA.
    # Never leave native auto-merge enabled on a mutable develop branch.
    for attempt in range(attempts):
        if not current():
            report("Develop changed while PR CI was running; leaving the PR for the next run.")
            return
        pr = get(f"pulls/{number}")
        if pr["state"] != "open":
            report("The promotion PR is no longer open; no merge requested.")
            return
        if not validate_pr(pr):
            report("PR head changed; skipping this outdated run.")
            return
        if pr.get("mergeable") is False:
            raise PromotionError("Merge conflicts: integrate main into develop and push again.")
        merge_sha = pr.get("merge_commit_sha")
        if pr.get("mergeable") is True and merge_sha:
            check_query = "?filter=latest&check_name=Main%20PR%20validation"
            checks = get(f"commits/{merge_sha}/check-runs{check_query}")["check_runs"]
            # If hosted checks are attached to the head instead, accept only
            # a check associated with this exact PR, head and base, never an
            # ordinary develop push or a check against a previous base.
            head_checks = get(f"commits/{sha}/check-runs{check_query}")["check_runs"]
            def linked_to_candidate(check):
                return check["head_sha"] == sha and any(
                    linked["number"] == number
                    and linked["head"]["sha"] == sha
                    and linked["base"]["sha"] == pr["base"]["sha"]
                    for linked in check.get("pull_requests", [])
                )
            checks += [check for check in head_checks if linked_to_candidate(check)]
            matching = [
                check for check in checks
                if check["name"] == PR_CHECK
                and (check["head_sha"] == merge_sha or linked_to_candidate(check))
                and check.get("app", {}).get("slug") == "github-actions"
                and check["app"]["id"] == app_id
            ]
            if matching:
                check = max(matching, key=lambda item: item["id"])
                if check["status"] == "completed":
                    if check["conclusion"] != "success":
                        raise PromotionError(f"PR validation did not pass: {check['conclusion']}.")
                    # Recheck the candidate and protection immediately before the
                    # server-side merge, which also atomically checks head SHA.
                    latest = get(f"pulls/{number}")
                    if not current() or latest["state"] != "open" or not validate_pr(latest):
                        report("Candidate changed before merge; no merge requested.")
                        return
                    if latest["merge_commit_sha"] != merge_sha or latest["base"]["sha"] != pr["base"]["sha"]:
                        continue
                    if required_check_source(get("branches/main/protection")) != app_id:
                        raise PromotionError("Required check source changed during promotion.")
                    result = api(f"{root}/pulls/{number}/merge", "PUT", {
                        "sha": sha, "merge_method": "merge",
                        "commit_title": f"Promote develop to main (#{number})",
                    })
                    if not result.get("merged"):
                        raise PromotionError(f"Protected merge refused: {result.get('message')}")
                    report(f"Merged into main: `{result['sha']}`. Main CI will now trigger CD.")
                    return
        if attempt % 4 == 0:
            print("Waiting for Main PR validation...", flush=True)
        sleep(15)
    raise PromotionError("Timed out waiting for PR CI; PR remains open. Rerun after it passes.")


if __name__ == "__main__":
    try:
        if not os.environ.get("GH_TOKEN"):
            raise PromotionError("Configure the PROMOTION_TOKEN Actions secret first.")
        promote(os.environ["GITHUB_REPOSITORY"], os.environ.get("TESTED_SHA", ""))
    except PromotionError as error:
        raise SystemExit(str(error)) from error
