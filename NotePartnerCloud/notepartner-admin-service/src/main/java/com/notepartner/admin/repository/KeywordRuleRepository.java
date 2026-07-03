package com.notepartner.admin.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import com.notepartner.admin.entity.KeywordRule;
import java.util.List;

@Repository
public interface KeywordRuleRepository extends JpaRepository<KeywordRule, Long> {
    List<KeywordRule> findByEnabledTrueOrderBySortOrderAsc();
    List<KeywordRule> findByRuleType(String ruleType);
}
