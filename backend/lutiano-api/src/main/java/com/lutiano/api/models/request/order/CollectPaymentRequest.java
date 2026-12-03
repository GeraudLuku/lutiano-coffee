package com.lutiano.api.models.request.order;

public record CollectPaymentRequest(Long cashReceivedXaf, String pickupCode, String overrideReason) {}
