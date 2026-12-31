package com.lutiano.api.models.response.business;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** The contact details anyone may see. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record PublicBusinessResponse(String name, String phone, String email, String address) {}
