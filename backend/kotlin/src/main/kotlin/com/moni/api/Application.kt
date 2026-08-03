package com.moni.api

import io.ktor.http.HttpStatusCode
import io.ktor.serialization.kotlinx.json.json
import io.ktor.server.application.Application
import io.ktor.server.application.call
import io.ktor.server.plugins.callloging.CallLogging
import io.ktor.server.plugins.contentnegotiation.ContentNegotiation
import io.ktor.server.plugins.statuspages.StatusPages
import io.ktor.server.request.header
import io.ktor.server.response.respond
import io.ktor.server.routing.get
import io.ktor.server.routing.patch
import io.ktor.server.routing.post
import io.ktor.server.routing.route
import io.ktor.server.routing.routing
import kotlinx.serialization.Serializable

@Serializable
data class ApiError(val code: String, val message: String)

@Serializable
data class ApiEnvelope<T>(val data: T? = null, val error: ApiError? = null)

@Serializable
data class HealthResponse(val status: String = "ok", val service: String = "moni-kotlin-api")

@Serializable
data class MigrationPlaceholder(val endpoint: String, val status: String = "pending", val details: String)

fun Application.module() {
    install(CallLogging)
    install(ContentNegotiation) {
        json()
    }
    install(StatusPages) {
        exception<Throwable> { call, _ ->
            call.respond(
                HttpStatusCode.InternalServerError,
                ApiEnvelope<Nothing>(error = ApiError(code = "internal_error", message = "Unexpected server error"))
            )
        }
    }

    routing {
        get("/v1/health") {
            call.respond(ApiEnvelope(data = HealthResponse()))
        }

        route("/v1") {
            get("/auth/session") {
                if (!hasBearerToken()) {
                    call.respondUnauthorized()
                    return@get
                }
                call.respondNotImplemented("/v1/auth/session")
            }

            get("/profiles/me") {
                if (!hasBearerToken()) {
                    call.respondUnauthorized()
                    return@get
                }
                call.respondNotImplemented("/v1/profiles/me")
            }

            patch("/profiles/me") {
                if (!hasBearerToken()) {
                    call.respondUnauthorized()
                    return@patch
                }
                call.respondNotImplemented("/v1/profiles/me")
            }

            get("/transactions") {
                if (!hasBearerToken()) {
                    call.respondUnauthorized()
                    return@get
                }
                call.respondNotImplemented("/v1/transactions")
            }

            get("/accounts") {
                if (!hasBearerToken()) {
                    call.respondUnauthorized()
                    return@get
                }
                call.respondNotImplemented("/v1/accounts")
            }

            get("/debts") {
                if (!hasBearerToken()) {
                    call.respondUnauthorized()
                    return@get
                }
                call.respondNotImplemented("/v1/debts")
            }

            get("/savings-goals") {
                if (!hasBearerToken()) {
                    call.respondUnauthorized()
                    return@get
                }
                call.respondNotImplemented("/v1/savings-goals")
            }

            get("/payment-reminders") {
                if (!hasBearerToken()) {
                    call.respondUnauthorized()
                    return@get
                }
                call.respondNotImplemented("/v1/payment-reminders")
            }

            post("/admin/toggle-ban") {
                if (!hasBearerToken()) {
                    call.respondUnauthorized()
                    return@post
                }
                call.respondNotImplemented("/v1/admin/toggle-ban")
            }

            post("/admin/feature-locks") {
                if (!hasBearerToken()) {
                    call.respondUnauthorized()
                    return@post
                }
                call.respondNotImplemented("/v1/admin/feature-locks")
            }
        }
    }
}

private suspend fun io.ktor.server.application.ApplicationCall.respondUnauthorized() {
    respond(
        HttpStatusCode.Unauthorized,
        ApiEnvelope<Nothing>(error = ApiError(code = "unauthorized", message = "Missing or invalid bearer token"))
    )
}

private suspend fun io.ktor.server.application.ApplicationCall.respondNotImplemented(endpoint: String) {
    respond(
        HttpStatusCode.NotImplemented,
        ApiEnvelope(
            data = MigrationPlaceholder(
                endpoint = endpoint,
                details = "Endpoint scaffolded for Supabase migration; implementation pending."
            )
        )
    )
}

private fun io.ktor.server.application.ApplicationCall.hasBearerToken(): Boolean {
    val authHeader = request.header("Authorization") ?: return false
    return authHeader.startsWith("Bearer ") && authHeader.length > "Bearer ".length
}
