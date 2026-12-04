package com.lutiano.api.service.otp;

import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.startsWith;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.lutiano.api.config.AppProperties;
import com.lutiano.api.definitions.enums.DeliveryStatus;
import com.lutiano.api.exception.ApiException;
import com.lutiano.api.proxy.SendResult;
import com.lutiano.api.service.notification.NotificationCatalog;
import com.lutiano.api.service.notification.NotificationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.HashOperations;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;

/** The hourly limit counts only codes a channel accepted, so a failed send does not use up the limit. */
class OtpServiceCountTest {
  private StringRedisTemplate redis;
  private NotificationService notifications;
  private ValueOperations<String, String> values;
  private OtpService otp;

  @BeforeEach void setUp() {
    redis = mock(StringRedisTemplate.class);
    notifications = mock(NotificationService.class);
    values = mock(ValueOperations.class);
    HashOperations<String, Object, Object> hashes = mock(HashOperations.class);
    when(redis.opsForValue()).thenReturn(values);
    when(redis.opsForHash()).thenReturn(hashes);
    otp = new OtpService(redis, notifications, new AppProperties.Otp(6, 300, 5, 60, 5, ""),
        new AppProperties.Jwt("test-secret-0123456789012345678901234567890", 8));
  }

  private void start(String purpose) {
    otp.start(purpose, "subject-1", NotificationCatalog.OTP_CUSTOMER, null, "Lena", "+237671234567", "en", false);
  }

  @Test void aFailedSendIsNotCounted() {
    when(notifications.sendCode(any(), any(), any(), any(), any(), any())).thenReturn(new SendResult(DeliveryStatus.FAILED, "boom"));

    assertThrows(ApiException.class, () -> start("customer-signin"));

    verify(values, never()).increment(anyString());
  }

  @Test void aSentCodeIsCounted() {
    when(notifications.sendCode(any(), any(), any(), any(), any(), any())).thenReturn(new SendResult(DeliveryStatus.SENT, null));
    when(values.increment(anyString())).thenReturn(1L);

    start("customer-signin");

    verify(values).increment(startsWith("hr:"));
  }

  @Test void aCodeLoggedInDevModeStillCounts() {
    when(notifications.sendCode(any(), any(), any(), any(), any(), any())).thenReturn(new SendResult(DeliveryStatus.LOGGED, "dev"));
    when(values.increment(anyString())).thenReturn(1L);

    start(OtpService.CUSTOMER_CHECKOUT);

    verify(values).increment(startsWith("hr:"));
  }

  @Test void theLimitStopsTheSixthCodeBeforeItIsSent() {
    when(values.get(anyString())).thenReturn("5");

    assertThrows(ApiException.class, () -> start(OtpService.CUSTOMER_CHECKOUT));

    verify(notifications, never()).sendCode(any(), any(), any(), any(), any(), any());
  }
}
