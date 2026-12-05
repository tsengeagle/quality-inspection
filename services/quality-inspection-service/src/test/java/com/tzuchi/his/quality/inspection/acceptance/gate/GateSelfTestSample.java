package com.tzuchi.his.quality.inspection.acceptance.gate;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.fail;

/**
 * 建置閘門的自我測試用的樣本（D-125）。平常通過。
 *
 * <p>環境變數 {@code GATE_SELFTEST=fail} 時失敗：CI 的「閘門的自我測試」用它確認
 * 「有一個不在清單上的失敗時，建置真的會失敗」。判定的邏輯有 buildSrc 的測試看著；
 * 這個樣本看的是 build.gradle 有沒有把測試結果交給判定、有沒有把問題變成建置失敗。</p>
 */
class GateSelfTestSample {

    @Test
    void failsWhenAsked() {
        if ("fail".equals(System.getenv("GATE_SELFTEST"))) {
            fail("GATE_SELFTEST=fail：這個失敗是閘門的自我測試要求的");
        }
    }
}
