package com.lutiano.api.service.whatsapp.flows;

import static org.junit.jupiter.api.Assertions.*;

import org.junit.jupiter.api.Test;

/** A typed quantity is a whole number from 1 to the cart limit; anything else is refused rather than guessed. */
class ShopFlowParseQuantityTest {

  @Test void aWholeNumberInRangeIsAccepted() {
    assertEquals(3, ShopFlow.parseQuantity("3"));
    assertEquals(3, ShopFlow.parseQuantity(" 3 "));
    assertEquals(12, ShopFlow.parseQuantity("x12"));
    assertEquals(50, ShopFlow.parseQuantity("50"));
  }

  @Test void zeroNegativeTooLargeAndNonNumbersAreRefused() {
    assertNull(ShopFlow.parseQuantity("0"));
    assertNull(ShopFlow.parseQuantity("-2"));
    assertNull(ShopFlow.parseQuantity("51"));
    assertNull(ShopFlow.parseQuantity("two"));
    assertNull(ShopFlow.parseQuantity("2.5"));
  }
}
