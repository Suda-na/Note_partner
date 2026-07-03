package com.notepartner.controllers;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.notepartner.dto.ChangePasswordRequest;
import com.notepartner.dto.CollaboratorDto;
import com.notepartner.dto.UpdateProfileRequest;
import com.notepartner.dto.UserResponseDto;
import com.notepartner.entities.User;
import com.notepartner.common.result.R;
import com.notepartner.services.UserService;
import com.notepartner.utility.ResponseSuccessUtils;

import jakarta.validation.Valid;

@RequestMapping("${app.api.prefix}/users")
@RestController
public class UserController {

    private final UserService userService;

    public UserController(UserService userService) {
        this.userService = userService;
    }

    @GetMapping("/me")
    public ResponseEntity<R<User>> authenticatedUser() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        User currentUser = (User) authentication.getPrincipal();
        return ResponseEntity.ok().body(R.ok(currentUser));
    }

    @GetMapping("/get")
    public ResponseEntity<R<List<UserResponseDto>>> allUsers() {
        List<UserResponseDto> users = userService.getAllUsers();
        return ResponseEntity.ok().body(R.ok(users, ResponseSuccessUtils.FETCH_ALL_USERS_SUCCESS));
    }

    // 步骤 4：使用 @AuthenticationPrincipal 替代 getUserFromHttpRequest
    @GetMapping("/exist/{email}")
    public ResponseEntity<R<CollaboratorDto>> checkCollaboratorExist(@PathVariable String email,
                                                                  @AuthenticationPrincipal User user) {
        CollaboratorDto collaboratorDto = userService.checkForUserExist(email);
        return ResponseEntity.ok().body(R.ok(collaboratorDto, ResponseSuccessUtils.CHECK_COLLABORATOR_EXIST));
    }

    @DeleteMapping("/delete")
    public ResponseEntity<R<Boolean>> deleteUser(@AuthenticationPrincipal User user) {
        boolean isDeleted = userService.deleteUser(user);
        return ResponseEntity.ok().body(R.ok(isDeleted, ResponseSuccessUtils.USER_DELETE_SUCCESS));
    }

    @PutMapping("/me")
    public ResponseEntity<R<UserResponseDto>> updateProfile(
            @AuthenticationPrincipal User user,
            @Valid @RequestBody UpdateProfileRequest request) {
        UserResponseDto updatedUser = userService.updateProfile(user, request);
        return ResponseEntity.ok().body(R.ok(updatedUser, "用户信息更新成功"));
    }

    @PutMapping("/me/password")
    public ResponseEntity<R<Boolean>> changePassword(
            @AuthenticationPrincipal User user,
            @Valid @RequestBody ChangePasswordRequest request) {
        userService.changePassword(user, request);
        return ResponseEntity.ok().body(R.ok(true, "密码修改成功"));
    }
}
