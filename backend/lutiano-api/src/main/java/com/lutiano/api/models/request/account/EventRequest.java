package com.lutiano.api.models.request.account;

import java.time.LocalDate;

/** An event request from the public website. {@code website} is a field people never see: only a robot fills it in. */
public record EventRequest(String eventType, LocalDate date, Integer guests, String details, String name, String phone, String email, String website) {}
