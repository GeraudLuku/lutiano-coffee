package com.lutiano.api.service.notification;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.lutiano.api.proxy.SmsClient;
import com.lutiano.api.proxy.WhatsAppClient;
import com.lutiano.api.repository.notification.NotificationRepository;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.task.SyncTaskExecutor;
import org.springframework.dao.CannotAcquireLockException;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** A notification that fails never breaks the action it is about, unless the database has already undone that action. */
class NotificationDeadlockTest {
  private final NotificationRepository repo = mock(NotificationRepository.class);
  private final NotificationService service = new NotificationService(repo, mock(SmsClient.class), mock(WhatsAppClient.class),
      mock(WhatsAppMessages.class), new SyncTaskExecutor(), mock(InAppNotifications.class));

  @AfterEach void noTransaction() { TransactionSynchronizationManager.setActualTransactionActive(false); }

  private void sendFailingWith(RuntimeException problem) {
    when(repo.person("user-1")).thenThrow(problem);
    service.send(NotificationCatalog.ORDER_EXPIRED, "user-1", Map.of("reference", "R-1"), "customer_order", "order-1");
  }

  @Test void aDeadlockInsideATransactionFailsTheAction() {
    TransactionSynchronizationManager.setActualTransactionActive(true);
    assertThrows(CannotAcquireLockException.class, () -> sendFailingWith(new CannotAcquireLockException("deadlock")));
  }

  @Test void aDeadlockAfterTheActionIsSavedIsOnlyLogged() {
    assertDoesNotThrow(() -> sendFailingWith(new CannotAcquireLockException("deadlock")));
  }

  @Test void anyOtherProblemIsOnlyLogged() {
    TransactionSynchronizationManager.setActualTransactionActive(true);
    assertDoesNotThrow(() -> sendFailingWith(new IllegalStateException("no template")));
  }
}
