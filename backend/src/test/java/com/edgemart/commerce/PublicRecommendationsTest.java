package com.edgemart.commerce;

import static org.junit.jupiter.api.Assertions.*;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.mock.web.MockHttpServletRequest;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

class PublicRecommendationsTest {
  @Test
  void onlyConfiguredLinksAreVisible() throws Exception {
    var json = new ObjectMapper();
    var accounts = new AccountService(null, new RateLimiter());
    var request = new MockHttpServletRequest();
    var store = new PublicRecommendations(json, "test-21", accounts);
    assertThrows(ApiException.class, () -> store.published(request));
    var member = new AccountService(null, new RateLimiter()) {
      @Override
      public Account current(HttpServletRequest req) {
        return new Account();
      }
    };
    for (var bad : new String[] {"", "wrong&tag=other"}) {
      var entries = new PublicRecommendations(json, bad, member).published(request);
      assertFalse(entries.isEmpty());
      assertTrue(entries.stream().allMatch(r -> r.link().isEmpty()));
    }
    var entries = new PublicRecommendations(json, "test-21", member).published(request);
    for (var r : entries) {
      assertEquals(
          "https://www.amazon.in/dp/"
              + r.id().substring("external-amazon-".length())
              + "?tag=test-21",
          r.link());
      assertFalse(r.name().isBlank());
      assertTrue(r.description().length() >= 40);
    }
  }
}
