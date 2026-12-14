package com.tzuchi.his.quality.inspection.infrastructure.persistence;

import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.util.ArrayList;
import java.util.List;

/**
 * D-165：在真的 Oracle 上驗證 schema（題目清單第 27 題，草稿 108）。
 * <ul>
 *   <li>Flyway 從空的 schema 套用全部 migration；</li>
 *   <li>Hibernate 以正式的 {@code Oracle12cDialect} 做 validate，不經過 {@link H2OracleCompatibleDialect} 的寬鬆比對；</li>
 *   <li>表名、欄名讀 Oracle 的資料字典；來回寫讀與 H2 共用 {@link SchemaRoundTripTests}。</li>
 * </ul>
 * 只在環境變數 {@code QI_ORACLE_URL} 有值時執行（CI 的 {@code oracle-schema} 工作；那個工作另外檢查這支測試確實執行、沒有被跳過）。
 * 本機：{@code docker run -d -p 1521:1521 -e ORACLE_PASSWORD=… -e APP_USER=qi -e APP_USER_PASSWORD=qi gvenzl/oracle-free:23.26.4-slim-faststart}，
 * 再設 {@code QI_ORACLE_URL=jdbc:oracle:thin:@localhost:1521/FREEPDB1}、{@code QI_ORACLE_USER}、{@code QI_ORACLE_PASSWORD}。
 * 這不是正式環境的版本（Oracle 19c 以上，D-045）。
 */
@DataJpaTest(properties = {
        "spring.jpa.database-platform=org.hibernate.dialect.Oracle12cDialect",
        "spring.flyway.enabled=true",
        "spring.jpa.hibernate.ddl-auto=validate"
})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@EnabledIfEnvironmentVariable(named = "QI_ORACLE_URL", matches = ".+")
class OracleDatabaseSchemaTest extends SchemaRoundTripTests {

    @DynamicPropertySource
    static void oracle(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> System.getenv("QI_ORACLE_URL"));
        registry.add("spring.datasource.username", () -> System.getenv("QI_ORACLE_USER"));
        registry.add("spring.datasource.password", () -> System.getenv("QI_ORACLE_PASSWORD"));
        registry.add("spring.datasource.driver-class-name", () -> "oracle.jdbc.OracleDriver");
    }

    @Override
    protected List<String> tableAndColumnNames() {
        List<String> names = new ArrayList<>(jdbc.queryForList("select table_name from user_tables", String.class));
        for (var row : jdbc.queryForList("select table_name, column_name from user_tab_columns")) {
            names.add(row.get("TABLE_NAME") + "." + row.get("COLUMN_NAME"));
        }
        return names;
    }
}
