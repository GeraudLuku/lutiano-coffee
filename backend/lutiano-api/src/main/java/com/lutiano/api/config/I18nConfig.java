package com.lutiano.api.config;

import jakarta.annotation.PostConstruct;
import java.util.List;
import java.util.Locale;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.LocaleResolver;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import org.springframework.web.servlet.i18n.AcceptHeaderLocaleResolver;
import org.springframework.context.i18n.LocaleContextHolder;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Response language. The request's {@code Accept-Language} picks English or French; anything else, or no header, is English.
 * Messages live in {@code i18n/messages*.properties} (see {@code spring.messages.*} in application.yml).
 */
@Configuration
public class I18nConfig implements WebMvcConfigurer {
  /** The languages the API answers in. English is the default and the fallback. */
  public static final List<Locale> SUPPORTED = List.of(Locale.ENGLISH, Locale.FRENCH);

  /** Background work has no request: it renders in English unless it passes a locale explicitly. */
  @PostConstruct
  void defaultLocale() { LocaleContextHolder.setDefaultLocale(Locale.ENGLISH); }

  @Bean
  public LocaleResolver localeResolver() {
    AcceptHeaderLocaleResolver resolver = new AcceptHeaderLocaleResolver();
    resolver.setSupportedLocales(SUPPORTED);
    resolver.setDefaultLocale(Locale.ENGLISH);
    return resolver;
  }

  @Override
  public void addInterceptors(InterceptorRegistry registry) {
    registry.addInterceptor(new HandlerInterceptor() {
      @Override
      public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        response.setHeader("Content-Language", LocaleContextHolder.getLocale().toLanguageTag());
        return true;
      }
    });
  }
}
