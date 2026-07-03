package com.notepartner.note.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.notepartner.note.entity.ListItems;

@Repository
public interface ListItemsRepository extends JpaRepository<ListItems, Integer> {

}

