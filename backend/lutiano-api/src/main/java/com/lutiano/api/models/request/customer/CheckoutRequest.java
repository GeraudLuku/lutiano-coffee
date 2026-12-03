package com.lutiano.api.models.request.customer;

/** The checkout form: the first name the customer types, the phone number, and whether the terms were accepted. */
public record CheckoutRequest(String phone, String firstName, Boolean acceptTerms, String language) {}
