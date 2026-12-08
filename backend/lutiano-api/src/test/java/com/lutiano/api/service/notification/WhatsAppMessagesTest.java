package com.lutiano.api.service.notification;

import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

import com.lutiano.api.config.AppProperties;
import com.lutiano.api.proxy.WhatsAppClient;
import com.lutiano.api.proxy.WhatsAppClient.Component;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** The OTP message: which template, and which parameters, for each app language. */
class WhatsAppMessagesTest {
  private static final String PHONE = "+237671234567";
  private WhatsAppClient client;
  private WhatsAppMessages messages;

  @BeforeEach void setUp() {
    client = mock(WhatsAppClient.class);
    AppProperties.WhatsApp config = new AppProperties.WhatsApp("live", "123", "token",
        Map.of("en", "lutiano_otp_en", "fr", "lutiano_otp_fr"), 1000, 2000, "", "", 60, 90, "https://graph.facebook.com");
    messages = new WhatsAppMessages(client, config);
  }

  @Test void anEnglishCodeUsesTheEnglishTemplateWithTheCodeInBodyAndButton() {
    messages.sendOtp(PHONE, "482915", "en");
    verify(client).sendTemplate(eq(PHONE), eq("lutiano_otp_en"), eq("en"),
        eq(List.of(Component.body("482915"), Component.urlButton("0", "482915"))));
  }

  @Test void aLanguageWithoutATemplateUsesFrench() {
    messages.sendOtp(PHONE, "482915", "de");
    verify(client).sendTemplate(eq(PHONE), eq("lutiano_otp_fr"), eq("fr"), anyList());
  }
}
