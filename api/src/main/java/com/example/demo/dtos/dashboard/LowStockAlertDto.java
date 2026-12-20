package com.example.demo.dtos.dashboard;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class LowStockAlertDto {
    private Long articleId;
    private String articleName;
    private String categoryName;
    private String supplierName;
    private int currentQuantity;
    private int threshold;
    private int recommendedReorderQty;
    private String severity;
    private double unitPrice;
    private double estimatedReorderCost;
}
