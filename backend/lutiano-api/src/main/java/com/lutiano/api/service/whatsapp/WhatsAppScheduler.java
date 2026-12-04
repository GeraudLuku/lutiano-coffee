package com.lutiano.api.service.whatsapp;

import com.lutiano.api.repository.whatsapp.WhatsAppCartRepository;
import com.lutiano.api.repository.whatsapp.WhatsAppInboundRepository;
import com.lutiano.api.repository.whatsapp.WhatsAppOutboundRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * The WhatsApp background work: handling waiting messages, sending the outbox, and a nightly tidy-up of old rows. The sweeps also
 * pick up anything a crashed instance left behind, since every row is only finished once it is marked done.
 */
@Component
public class WhatsAppScheduler {
  private static final Logger log = LoggerFactory.getLogger(WhatsAppScheduler.class);
  static final int RETAIN_DAYS = 30;
  private final WhatsAppProcessor processor;
  private final WhatsAppOutbox outbox;
  private final WhatsAppInboundRepository inbound;
  private final WhatsAppOutboundRepository outboundRows;
  private final WhatsAppCartRepository carts;

  public WhatsAppScheduler(WhatsAppProcessor processor, WhatsAppOutbox outbox, WhatsAppInboundRepository inbound,
                           WhatsAppOutboundRepository outboundRows, WhatsAppCartRepository carts) {
    this.processor = processor; this.outbox = outbox; this.inbound = inbound; this.outboundRows = outboundRows; this.carts = carts;
  }

  @Scheduled(fixedDelay = 2_000, initialDelay = 5_000)
  public void handleInbox() {
    processor.drain();
  }

  @Scheduled(fixedDelay = 1_000, initialDelay = 5_000)
  public void sendOutbox() {
    outbox.drain();
  }

  /** Removes what is no longer needed: finished messages and carts nobody has touched for {@link #RETAIN_DAYS} days. */
  @Scheduled(cron = "0 45 3 * * *", zone = "Africa/Douala")
  public void housekeeping() {
    int messages = inbound.purgeProcessedOlderThan(RETAIN_DAYS) + outboundRows.purgeOlderThan(RETAIN_DAYS);
    int cartsRemoved = carts.purgeUntouchedOlderThan(RETAIN_DAYS);
    log.info("WhatsApp housekeeping removed {} message rows and {} carts.", messages, cartsRemoved);
  }
}
