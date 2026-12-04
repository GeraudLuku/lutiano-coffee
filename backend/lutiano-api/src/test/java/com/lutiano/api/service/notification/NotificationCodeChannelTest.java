package com.lutiano.api.service.notification;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.lutiano.api.definitions.enums.MessageChannel;
import com.lutiano.api.definitions.enums.DeliveryStatus;
import com.lutiano.api.proxy.SendResult;
import com.lutiano.api.proxy.WhatsAppClient;
import com.lutiano.api.proxy.SmsClient;
import com.lutiano.api.repository.notification.NotificationRepository;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.task.SyncTaskExecutor;

/** A one-time code goes by WhatsApp first; if WhatsApp fails, the same code goes by SMS. */
class NotificationCodeChannelTest {
  private static final String PHONE = "+237671234567";

  private NotificationRepository repo;
  private SmsClient sms;
  private WhatsAppMessages whatsapp;
  private NotificationService service;

  @BeforeEach void setUp() {
    repo = mock(NotificationRepository.class);
    sms = mock(SmsClient.class);
    whatsapp = mock(WhatsAppMessages.class);
    service = new NotificationService(repo, sms, mock(WhatsAppClient.class), whatsapp, new SyncTaskExecutor(), mock(InAppNotifications.class));
  }

  private SendResult sendSignInCode() {
    return service.sendCode(NotificationCatalog.OTP_SIGN_IN, "user-1", "Lena", "671234567", "fr", Map.of("code", "123456"));
  }

  @Test void whenWhatsAppSendsTheCodeGoesOnlyByWhatsApp() {
    when(whatsapp.sendOtp(PHONE, "123456", "fr")).thenReturn(new SendResult(DeliveryStatus.SENT, null));

    assertEquals(DeliveryStatus.SENT, sendSignInCode().status());

    verifyNoInteractions(sms);
    verify(repo).markAttempt(anyString(), eq(MessageChannel.WHATSAPP), eq("SENT"), isNull());
  }

  @Test void whenWhatsAppFailsTheSameCodeGoesBySms() {
    when(whatsapp.sendOtp(PHONE, "123456", "fr")).thenReturn(new SendResult(DeliveryStatus.FAILED, "HTTP 400: not a WhatsApp user"));
    when(sms.send(eq(PHONE), contains("123456"), eq(true))).thenReturn(new SendResult(DeliveryStatus.SENT, null));

    assertEquals(DeliveryStatus.SENT, sendSignInCode().status());

    verify(sms, times(1)).send(eq(PHONE), contains("123456"), eq(true));
    verify(repo).markAttempt(anyString(), eq(MessageChannel.SMS), eq("SENT"), isNull());
  }

  @Test void ifBothChannelsFailTheResultIsFailed() {
    when(whatsapp.sendOtp(PHONE, "123456", "fr")).thenReturn(new SendResult(DeliveryStatus.FAILED, "timeout"));
    when(sms.send(eq(PHONE), contains("123456"), eq(true))).thenReturn(new SendResult(DeliveryStatus.FAILED, "HTTP 500"));

    assertEquals(DeliveryStatus.FAILED, sendSignInCode().status());
  }
}
