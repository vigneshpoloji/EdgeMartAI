package com.edgemart.commerce;

import static org.junit.jupiter.api.Assertions.*;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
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
    var siteStripe = Map.of(
        "1847941834", "52c3466d3ae322791f3a1bc7f83a7400",
        "0349413681", "96c9017e1319ea9fad63aa720f3da988",
        "9390166268", "b3ea7ec1d9af802ebb1c9d9756f2200a",
        "8172234988", "f0e60fc74f9f91dbffdb3661530ec754");
    assertEquals(25, entries.size());
    int matched = 0;
    for (var r : entries) {
      String asin = r.id().substring("external-amazon-".length());
      String expected = "https://www.amazon.in/dp/" + asin;
      if (siteStripe.containsKey(asin)) {
        expected += "?th=1&linkCode=ll2&tag=test-21&linkId=" + siteStripe.get(asin) + "&ref_=as_li_ss_tl";
        matched++;
      } else {
        expected += "?tag=test-21";
      }
      assertEquals(expected, r.link());
      assertFalse(r.name().isBlank());
      assertTrue(r.description().length() >= 40);
    }
    assertEquals(siteStripe.size(), matched);
  }
}
