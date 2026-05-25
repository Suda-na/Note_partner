package com.notepartner.repositories;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.notepartner.entities.ListItems;

@Repository
public interface ListItemsRepository extends JpaRepository<ListItems, Integer> {

}
