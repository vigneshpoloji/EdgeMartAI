package com.edgemart.commerce;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.util.HashSet;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Signed-in customer catalogue. It has no access to local drafts, seller inventory or checkout. */
@RestController
public class PublicRecommendations {
  record Product(String asin, String department, String name, String description) {}

  record Recommendation(
      String id,
      String merchant,
      String name,
      String department,
      String description,
      String link) {}

  private final AccountService accounts;
  private final List<Recommendation> published;

  public PublicRecommendations(ObjectMapper mapper, @Value("${AMAZON_ASSOCIATES_TAG:}") String tag, AccountService accounts)
      throws IOException {
    this.accounts = accounts;
    List<Product> products;
    try (var stream = new ClassPathResource("recommendations.json").getInputStream()) {
      products = mapper.readValue(stream, new TypeReference<>() {});
    }
    var ids = new HashSet<String>();
    boolean enabled = tag.matches("[a-zA-Z0-9_-]{3,120}");
    published =
        products.stream()
            .map(
                item -> {
                  if (!item.asin().matches("[A-Z0-9]{10}") || !ids.add(item.asin()))
                    throw new IllegalArgumentException("Invalid or repeated catalogue ASIN");
                  String link =
                      enabled ? "https://www.amazon.in/dp/" + item.asin() + "?tag=" + tag : "";
                  return new Recommendation(
                      "external-amazon-" + item.asin(),
                      "amazon",
                      item.name(),
                      item.department(),
                      item.description(),
                      link);
                })
            .toList();
  }

  @GetMapping("/api/external-recommendations")
  public List<Recommendation> published(HttpServletRequest request) {
    accounts.current(request);
    return published;
  }
}
