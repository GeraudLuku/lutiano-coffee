package com.lutiano.api.service.whatsapp;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.lutiano.api.config.AppProperties;
import com.lutiano.api.repository.whatsapp.WhatsAppConversationRepository;
import com.lutiano.api.repository.whatsapp.WhatsAppInboundRepository;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.PlatformTransactionManager;

class WhatsAppProcessorTest {
  private static final String WA = "237671000900";
  private WhatsAppInboundRepository inbound;
  private WhatsAppBot bot;
  private WhatsAppOutbox outbox;
  private WhatsAppProcessor processor;

  @BeforeEach void setUp() {
    WhatsAppConversationRepository conversations = mock(WhatsAppConversationRepository.class);
    inbound = mock(WhatsAppInboundRepository.class);
    bot = mock(WhatsAppBot.class);
    outbox = mock(WhatsAppOutbox.class);
    WhatsAppTexts texts = mock(WhatsAppTexts.class);
    AppProperties.WhatsApp config = new AppProperties.WhatsApp("dev", "", "", Map.of(), 5000, 10000, "", "", 60, 90, "https://graph.facebook.com");
    processor = new WhatsAppProcessor(conversations, inbound, bot, outbox, texts, new ObjectMapper(),
        mock(PlatformTransactionManager.class), config);

    when(conversations.lock(WA)).thenReturn(Optional.of(Map.of("id", "conv-1", "wa_id", WA, "language", "fr", "state", "MENU")));
    when(inbound.lockIfWaiting(7L)).thenReturn(Optional.of(Map.of("id", 7L, "kind", "TEXT", "payload", "{\"text\":\"hi\"}")));
  }

  @Test void anUnexpectedFailureMarksTheMessageFailedQueuesTheApologyAndSendsIt() {
    doThrow(new IllegalStateException("boom")).when(bot).handle(any(), any());

    processor.handle(WA, 7L);

    verify(inbound).markFailed(7L, "IllegalStateException");
    verify(inbound, never()).markProcessed(anyLong());
    verify(outbox).enqueue(eq(WA), eq("conv-1"), anyMap());
    verify(outbox).sendPending(WA);
  }

  @Test void aMessageThatIsNoLongerWaitingIsLeftAlone() {
    when(inbound.lockIfWaiting(8L)).thenReturn(Optional.empty());

    processor.handle(WA, 8L);

    verifyNoInteractions(bot);
    verify(inbound, never()).markFailed(anyLong(), any());
    verify(outbox).sendPending(WA);
  }
}
