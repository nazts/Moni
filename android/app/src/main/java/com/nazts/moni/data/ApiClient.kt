package com.nazts.moni.data

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Path
import retrofit2.converter.kotlinx.serialization.asConverterFactory
import okhttp3.MediaType.Companion.toMediaType

private const val BASE_URL = "http://10.0.2.2:8080/"

@Serializable
data class AuthRequest(val email: String, val password: String, val name: String? = null)

@Serializable
data class AuthResponse(val token: String, val name: String)

@Serializable
data class TaskResponse(val id: Long, val title: String, val done: Boolean)

@Serializable
data class CreateTaskRequest(val title: String)

@Serializable
data class UpdateTaskRequest(val done: Boolean)

interface MoniApi {
    @POST("v1/auth/register")
    suspend fun register(@Body body: AuthRequest): AuthResponse

    @POST("v1/auth/login")
    suspend fun login(@Body body: AuthRequest): AuthResponse

    @GET("v1/tasks")
    suspend fun tasks(@Header("Authorization") bearer: String): List<TaskResponse>

    @POST("v1/tasks")
    suspend fun createTask(@Header("Authorization") bearer: String, @Body body: CreateTaskRequest): TaskResponse

    @PATCH("v1/tasks/{id}")
    suspend fun updateTask(
        @Header("Authorization") bearer: String,
        @Path("id") id: Long,
        @Body body: UpdateTaskRequest,
    ): TaskResponse
}

object ApiClient {
    fun create(): MoniApi {
        val logger = HttpLoggingInterceptor().apply { level = HttpLoggingInterceptor.Level.BASIC }
        val client = OkHttpClient.Builder().addInterceptor(logger).build()
        val json = Json { ignoreUnknownKeys = true }

        val retrofit = Retrofit.Builder()
            .baseUrl(BASE_URL)
            .client(client)
            .addConverterFactory(json.asConverterFactory("application/json".toMediaType()))
            .build()

        return retrofit.create(MoniApi::class.java)
    }
}
