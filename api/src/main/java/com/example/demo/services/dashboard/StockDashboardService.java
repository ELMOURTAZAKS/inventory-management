package com.example.demo.services.dashboard;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import org.springframework.stereotype.Service;

import com.example.demo.dtos.dashboard.DashboardStats;
import com.example.demo.dtos.dashboard.LowStockAlertDto;
import com.example.demo.dtos.dashboard.StockEntryProgressDto;
import com.example.demo.dtos.dashboard.StockExitProgressDto;
import com.example.demo.models.Article;
import com.example.demo.repositories.ArticleRepository;
import com.example.demo.repositories.CategoryRepository;
import com.example.demo.repositories.StockEntryRepository;
import com.example.demo.repositories.StockExitRepository;
import com.example.demo.repositories.SupplierRepository;

@Service
public class StockDashboardService implements IStockDashboardService {

    private static final int DEFAULT_LOW_STOCK_THRESHOLD = 10;
    private static final int TARGET_STOCK_BUFFER = 25;

    private final SupplierRepository supplierRepository;
    private final StockEntryRepository stockEntryRepository;
    private final StockExitRepository stockExitRepository;
    private final ArticleRepository articleRepository;
    private final CategoryRepository categoryRepository;

    public StockDashboardService(
            StockExitRepository stockExitRepository,
            ArticleRepository articleRepository,
            StockEntryRepository stockEntryRepository,
            CategoryRepository categoryRepository,
            SupplierRepository supplierRepository) {
        this.supplierRepository = supplierRepository;
        this.articleRepository = articleRepository;
        this.categoryRepository = categoryRepository;
        this.stockEntryRepository = stockEntryRepository;
        this.stockExitRepository = stockExitRepository;
    }

    @Override
    public DashboardStats getDashboardStats() {
        List<Article> allArticles = articleRepository.findAll();
        double totalValue = allArticles.stream()
                .mapToDouble(a -> a.getPrice() * a.getQuantity())
                .sum();
        long totalUnits = allArticles.stream()
                .mapToLong(Article::getQuantity)
                .sum();

        DashboardStats dashboardStats = new DashboardStats();
        dashboardStats.setNumberOfSuppliers(supplierRepository.count());
        dashboardStats.setNumberOfArticles((long) allArticles.size());
        dashboardStats.setNumberOfCategorys(categoryRepository.count());
        dashboardStats.setOutOfStock(articleRepository.countByQuantityLessThanEqual(DEFAULT_LOW_STOCK_THRESHOLD));
        dashboardStats.setTotalStockValue(Math.round(totalValue * 100.0) / 100.0);
        dashboardStats.setTotalUnits(totalUnits);
        return dashboardStats;
    }

    @Override
    public List<LowStockAlertDto> getLowStockAlerts(int threshold) {
        int effectiveThreshold = threshold > 0 ? threshold : DEFAULT_LOW_STOCK_THRESHOLD;
        return articleRepository.findByQuantityLessThanEqual(effectiveThreshold).stream()
                .sorted(Comparator.comparingInt(Article::getQuantity))
                .map(article -> {
                    int qty = article.getQuantity();
                    String severity = qty == 0 ? "OUT_OF_STOCK" : (qty <= 5 ? "CRITICAL" : "LOW");
                    int reorderQty = Math.max(TARGET_STOCK_BUFFER - qty, 10);
                    double cost = Math.round(reorderQty * article.getPrice() * 100.0) / 100.0;
                    String categoryName = article.getCategory() != null ? article.getCategory().getName() : "Uncategorized";
                    String supplierName = article.getSupplier() != null ? article.getSupplier().getName() : "Unassigned";
                    return new LowStockAlertDto(
                            article.getId(),
                            article.getName(),
                            categoryName,
                            supplierName,
                            qty,
                            effectiveThreshold,
                            reorderQty,
                            severity,
                            article.getPrice(),
                            cost);
                })
                .toList();
    }

    @Override
    public List<StockEntryProgressDto> getStockEntryProgress() {
        List<Object[]> result = stockEntryRepository.getStockEntryProgress();
        List<StockEntryProgressDto> progressDTOs = new ArrayList<>();

        for (Object[] row : result) {
            String month = (String) row[0];
            int totalQuantity = ((Number) row[1]).intValue();
            progressDTOs.add(new StockEntryProgressDto(month, totalQuantity));
        }

        return progressDTOs;
    }

    @Override
    public List<StockExitProgressDto> getStockExitProgress() {
        List<Object[]> result = stockExitRepository.getStockExitProgress();
        List<StockExitProgressDto> progressDTOs = new ArrayList<>();

        for (Object[] row : result) {
            String month = (String) row[0];
            int totalQuantity = ((Number) row[1]).intValue();
            progressDTOs.add(new StockExitProgressDto(month, totalQuantity));
        }

        return progressDTOs;
    }
}
