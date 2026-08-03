package com.nazts.moni.domain

import com.nazts.moni.data.AuthRequest
import com.nazts.moni.data.AuthResponse
import com.nazts.moni.data.CreateTaskRequest
import com.nazts.moni.data.MoniApi
import com.nazts.moni.data.TaskResponse
import com.nazts.moni.data.UpdateTaskRequest

class AuthRepository(private val api: MoniApi) {
    suspend fun register(name: String, email: String, password: String): AuthResponse =
        api.register(AuthRequest(email = email, password = password, name = name))

    suspend fun login(email: String, password: String): AuthResponse =
        api.login(AuthRequest(email = email, password = password))

    suspend fun tasks(token: String): List<TaskResponse> = api.tasks("Bearer " + token)

    suspend fun createTask(token: String, title: String): TaskResponse =
        api.createTask("Bearer " + token, CreateTaskRequest(title))

    suspend fun updateTask(token: String, id: Long, done: Boolean): TaskResponse =
        api.updateTask("Bearer " + token, id, UpdateTaskRequest(done))
}
