package com.tzuchi.his.quality.inspection.infrastructure.persistence;

import org.springframework.boot.test.autoconfigure.jdbc.AutoConfigureTestDatabase;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;

import java.util.ArrayList;
import java.util.List;

/**
 * D-045 第 5、6 點：schema 由 Flyway 的 migration 建立，以 H2 Oracle 相容模式與 Oracle 方言驗證。
 * 這是正式環境（Oracle 19c 以上）在 CI 上能做到的最接近驗證；無法取代在院內 19c 實際執行 migration。
 * 來回寫讀的測試在 {@link SchemaRoundTripTests}；同一組在真的 Oracle 上另跑一次（D-165，{@link OracleDatabaseSchemaTest}）。
 */
@DataJpaTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:oracle-schema;MODE=Oracle;DB_CLOSE_DELAY=-1",
        "spring.jpa.database-platform=com.tzuchi.his.quality.inspection.infrastructure.persistence.H2OracleCompatibleDialect",
        "spring.flyway.enabled=true",
        "spring.jpa.hibernate.ddl-auto=validate"
})
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
class OracleSchemaMigrationTest extends SchemaRoundTripTests {

    @Override
    protected List<String> tableAndColumnNames() {
        List<String> names = new ArrayList<>(jdbc.queryForList(
                "select table_name from information_schema.tables where table_schema = 'PUBLIC'", String.class));
        for (var row : jdbc.queryForList(
                "select table_name, column_name from information_schema.columns where table_schema = 'PUBLIC'")) {
            names.add(row.get("TABLE_NAME") + "." + row.get("COLUMN_NAME"));
        }
        return names;
    }
}
