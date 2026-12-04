package com.lutiano.api.service.whatsapp;

import java.time.Duration;
import java.util.Map;
import java.util.Optional;
import com.lutiano.api.proxy.ImageStorage;
import com.lutiano.api.proxy.WhatsAppClient;
import com.lutiano.api.repository.whatsapp.WhatsAppCatalogRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

/**
 * The picture above a product message. Photos stay in the private bucket: the bot reads the bytes, uploads them to Meta once and
 * then refers to them by id. Meta keeps an upload for 30 days, so the id is cached for less than that. A product without a photo
 * uses its category's photo; when neither can be sent, the message goes without a picture.
 */
@Service
public class WhatsAppMedia {
  private static final Logger log = LoggerFactory.getLogger(WhatsAppMedia.class);
  static final Duration CACHE_TTL = Duration.ofDays(25);
  private final ImageStorage images;
  private final WhatsAppClient client;
  private final WhatsAppCatalogRepository catalog;
  private final StringRedisTemplate redis;

  public WhatsAppMedia(ImageStorage images, WhatsAppClient client, WhatsAppCatalogRepository catalog, StringRedisTemplate redis) {
    this.images = images; this.client = client; this.catalog = catalog; this.redis = redis;
  }

  /** The Cloud API image object for a product's picture (its own photo, else its category's), or empty when there is none. */
  public Optional<Map<String, Object>> header(String productImage, String categoryName) {
    Optional<Map<String, Object>> own = image(productImage);
    return own.isPresent() ? own : image(catalog.categoryImage(categoryName));
  }

  Optional<Map<String, Object>> image(String path) {
    if (path == null || path.isBlank()) return Optional.empty();
    if (path.startsWith("https://")) return Optional.of(Map.of("link", path));   // an older record that already is a public link
    String key = "wa:media:" + path;
    String cached = redis.opsForValue().get(key);
    if (cached != null) return Optional.of(Map.of("id", cached));
    String[] parts = path.split("/");   // "", "media", kind, ownerId, file
    if (parts.length != 5 || !"media".equals(parts[1]) || !ImageStorage.KINDS.contains(parts[2])) {
      log.warn("A catalogue picture has an unexpected path and was not sent.");
      return Optional.empty();
    }
    try {
      Optional<ImageStorage.StoredImage> stored = images.load(parts[2], parts[3], parts[4]);
      if (stored.isEmpty()) return Optional.empty();
      Optional<String> id = client.uploadImage(stored.get().bytes(), stored.get().contentType(), parts[4]);
      if (id.isEmpty()) return Optional.empty();
      redis.opsForValue().set(key, id.get(), CACHE_TTL);
      return Optional.of(Map.of("id", id.get()));
    } catch (Exception e) {
      log.error("Could not prepare a catalogue picture for WhatsApp: {}", e.toString());
      return Optional.empty();
    }
  }
}
