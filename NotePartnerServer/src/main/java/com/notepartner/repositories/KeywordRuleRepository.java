package com.notepartner.repositories;

import com.notepartner.entities.KeywordRule;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface KeywordRuleRepository extends JpaRepository<KeywordRule, Long> {
    
    List<KeywordRule> findByEnabledTrueOrderBySortOrderAsc();
    
    List<KeywordRule> findByRuleTypeAndEnabledTrueOrderBySortOrderAsc(String ruleType);
}