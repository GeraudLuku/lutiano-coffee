package com.lutiano.api.service.notification;

import java.util.List;
import com.lutiano.api.config.AppProperties;
import com.lutiano.api.proxy.SendResult;
import com.lutiano.api.proxy.WhatsAppClient;
import com.lutiano.api.proxy.WhatsAppClient.Component;
import org.springframework.stereotype.Service;

/**
 * The WhatsApp messages the platform sends, one method each. A method picks the approved template for the app language
 * and fills its parameters; the transport is {@link WhatsAppClient}. Add a method per new message, not per new template.
 */
@Service
public class WhatsAppMessages {
  private final WhatsAppClient client;
  private final AppProperties.WhatsApp config;

  public WhatsAppMessages(WhatsAppClient client, AppProperties.WhatsApp config) {
    this.client = client; this.config = config;
  }

  /** A one-time code with the authentication template: the code is the body parameter and the copy-code button's parameter. */
  public SendResult sendOtp(String phone, String code, String language) {
    String lang = "en".equals(language) ? "en" : "fr";
    return client.sendTemplate(phone, config.otpTemplates().get(lang), lang,
        List.of(Component.body(code), Component.urlButton("0", code)));
  }
}
