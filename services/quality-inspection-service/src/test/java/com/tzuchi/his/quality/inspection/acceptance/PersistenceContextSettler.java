package com.tzuchi.his.quality.inspection.acceptance;

import org.springframework.context.ApplicationContext;

import javax.persistence.EntityManager;

/**
 * 每一步成功之後，把寫入送到資料庫並清空持久化脈絡（D-147 第 9 點）。
 *
 * <p>範例整個在一個會回滾的交易裡執行（{@link AcceptanceExamplesTest}）。不清空時，後面的步驟讀到的是
 * 記憶體裡的同一個物件，資料表的型別與限制（例如小數的位數）不會被看見：漏網 E-14 的權重四位小數因此沒有被範例擋下。
 * 清空之後，下一步從資料表讀回來。被拒絕的步驟不處理：交易已經標成回滾，送出寫入沒有意義。</p>
 */
final class PersistenceContextSettler implements Runnable {

    private final EntityManager entityManager;

    PersistenceContextSettler(ApplicationContext context) {
        this.entityManager = context.getBean(EntityManager.class);
    }

    @Override
    public void run() {
        entityManager.flush();
        entityManager.clear();
    }
}
