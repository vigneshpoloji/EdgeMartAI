package com.edgemart.commerce;

import static org.junit.jupiter.api.Assertions.*;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

class PublicRecommendationsTest {
  @Test
  void onlyConfiguredLinksAreVisible() throws Exception {
    var json = new ObjectMapper();
    for (var bad : new String[] {"", "wrong&tag=other"}) {
      var entries = new PublicRecommendations(json, bad).published();
      assertFalse(entries.isEmpty());
      assertTrue(entries.stream().allMatch(r -> r.link().isEmpty()));
    }
    var entries = new PublicRecommendations(json, "test-21").published();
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
