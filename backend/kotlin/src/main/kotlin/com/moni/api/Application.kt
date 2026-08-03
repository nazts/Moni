package com.moni.api

import at.favre.lib.crypto.bcrypt.BCrypt
import com.auth0.jwt.JWT
import com.auth0.jwt.algorithms.Algorithm
import com.zaxxer.hikari.HikariConfig
import com.zaxxer.hikari.HikariDataSource
import io.ktor.http.HttpStatusCode
import io.ktor.serialization.kotlinx.json.json
import io.ktor.server.application.Application
import io.ktor.server.application.call
import io.ktor.server.application.install
import io.ktor.server.auth.authenticate
import io.ktor.server.auth.jwt.JWTPrincipal
import io.ktor.server.auth.jwt.jwt
import io.ktor.server.auth.principal
import io.ktor.server.engine.embeddedServer
import io.ktor.server.netty.Netty
import io.ktor.server.plugins.callloging.CallLogging
import io.ktor.server.plugins.contentnegotiation.ContentNegotiation
import io.ktor.server.plugins.statuspages.StatusPages
import io.ktor.server.plugins.statuspages.exception
import io.ktor.server.request.receive
import io.ktor.server.response.respond
import io.ktor.server.routing.get
import io.ktor.server.routing.patch
import io.ktor.server.routing.post
import io.ktor.server.routing.routing
import kotlinx.serialization.Serializable
import org.jetbrains.exposed.sql.Database
import org.jetbrains.exposed.sql.ResultRow
import org.jetbrains.exposed.sql.SchemaUtils
import org.jetbrains.exposed.sql.SqlExpressionBuilder.eq
import org.jetbrains.exposed.sql.Table
import org.jetbrains.exposed.sql.insert
import org.jetbrains.exposed.sql.selectAll
import org.jetbrains.exposed.sql.transactions.transaction
import org.jetbrains.exposed.sql.update
import java.time.Instant
import java.util.UUID

data class Env(
    val dbUrl: String = System.getenv("DATABASE_URL") ?: "jdbc:postgresql://localhost:5432/moni",
    val dbUser: String = System.getenv("DATABASE_USER") ?: "moni",
    val dbPassword: String = System.getenv("DATABASE_PASSWORD") ?: "moni",
    val jwtIssuer: String = System.getenv("JWT_ISSUER") ?: "moni-api",
    val jwtAudience: String = System.getenv("JWT_AUDIENCE") ?: "moni-mobile",
    val jwtSecret: String = System.getenv("JWT_SECRET") ?: "change-me-in-production",
)

object Users : Table("users") {
    val id = long("id").autoIncrement()
    val email = varchar("email", 320).uniqueIndex()
    val passwordHash = varchar("password_hash", 120)
    val name = varchar("name", 120)
    val createdAt = long("created_at")
    override val primaryKey = PrimaryKey(id)
}

object Tasks : Table("tasks") {
    val id = long("id").autoIncrement()
    val userId = long("user_id").references(Users.id)
    val title = varchar("title", 200)
    val done = bool("done").default(false)
    val createdAt = long("created_at")
    override val primaryKey = PrimaryKey(id)
}

@Serializable
data class AuthRequest(val email: String, val password: String, val name: String? = null)

@Serializable
data class AuthResponse(val token: String, val name: String)

@Serializable
data class TaskRequest(val title: String)

@Serializable
data class TaskUpdateRequest(val done: Boolean)

@Serializable
data class TaskResponse(val id: Long, val title: String, val done: Boolean)

@Serializable
data class ErrorResponse(val message: String)

private fun hashPassword(password: String): String =
    BCrypt.withDefaults().hashToString(12, password.toCharArray())

private fun verifyPassword(password: String, hash: String): Boolean =
    BCrypt.verifyer().verify(password.toCharArray(), hash).verified

private fun tokenFor(userId: Long, env: Env): String {
    val algorithm = Algorithm.HMAC256(env.jwtSecret)
    return JWT.create()
        .withIssuer(env.jwtIssuer)
        .withAudience(env.jwtAudience)
        .withSubject(userId.toString())
        .withClaim("uid", userId)
        .sign(algorithm)
}

private fun userFromRow(row: ResultRow): Pair<Long, String> = row[Users.id] to row[Users.name]

fun main() {
    embeddedServer(Netty, host = "0.0.0.0", port = 8080, module = Application::module).start(wait = true)
}

fun Application.module() {
    val env = Env()

    val hikariConfig = HikariConfig().apply {
        jdbcUrl = env.dbUrl
        username = env.dbUser
        password = env.dbPassword
        maximumPoolSize = 10
        isAutoCommit = false
        transactionIsolation = "TRANSACTION_REPEATABLE_READ"
    }
    val dataSource = HikariDataSource(hikariConfig)
    Database.connect(dataSource)

    transaction {
        SchemaUtils.create(Users, Tasks)
    }

    install(CallLogging)
    install(ContentNegotiation) { json() }
    install(StatusPages) {
        exception<Throwable> { call, cause ->
            call.respond(HttpStatusCode.InternalServerError, ErrorResponse(cause.message ?: "internal error"))
        }
    }

    install(io.ktor.server.auth.Authentication) {
        jwt("auth-jwt") {
            realm = "moni"
            verifier(
                JWT
                    .require(Algorithm.HMAC256(env.jwtSecret))
                    .withIssuer(env.jwtIssuer)
                    .withAudience(env.jwtAudience)
                    .build(),
            )
            validate { credential ->
                credential.payload.getClaim("uid")?.asLong()?.let { JWTPrincipal(credential.payload) }
            }
        }
    }

    routing {
        get("/v1/health") {
            call.respond(mapOf("status" to "ok", "service" to "moni-kotlin-api"))
        }

        post("/v1/auth/register") {
            val body = call.receive<AuthRequest>()
            if (body.email.isBlank() || body.password.length < 6 || body.name.isNullOrBlank()) {
                call.respond(HttpStatusCode.BadRequest, ErrorResponse("name, email y password(>=6) son requeridos"))
                return@post
            }

            val inserted = transaction {
                val exists = Users.selectAll().where { Users.email eq body.email.lowercase() }.singleOrNull()
                if (exists != null) return@transaction null

                val id = Users.insert {
                    it[email] = body.email.lowercase()
                    it[passwordHash] = hashPassword(body.password)
                    it[name] = body.name.trim()
                    it[createdAt] = Instant.now().epochSecond
                }[Users.id]
                id to body.name.trim()
            }

            if (inserted == null) {
                call.respond(HttpStatusCode.Conflict, ErrorResponse("email ya registrado"))
                return@post
            }

            call.respond(AuthResponse(token = tokenFor(inserted.first, env), name = inserted.second))
        }

        post("/v1/auth/login") {
            val body = call.receive<AuthRequest>()
            val user = transaction {
                Users.selectAll().where { Users.email eq body.email.lowercase() }.singleOrNull()?.let { row ->
                    Triple(row[Users.id], row[Users.name], row[Users.passwordHash])
                }
            }

            if (user == null || !verifyPassword(body.password, user.third)) {
                call.respond(HttpStatusCode.Unauthorized, ErrorResponse("credenciales invalidas"))
                return@post
            }

            call.respond(AuthResponse(token = tokenFor(user.first, env), name = user.second))
        }

        authenticate("auth-jwt") {
            get("/v1/me") {
                val uid = call.principal<JWTPrincipal>()?.payload?.getClaim("uid")?.asLong()
                if (uid == null) {
                    call.respond(HttpStatusCode.Unauthorized, ErrorResponse("token invalido"))
                    return@get
                }

                val user = transaction {
                    Users.selectAll().where { Users.id eq uid }.singleOrNull()?.let(::userFromRow)
                }
                if (user == null) {
                    call.respond(HttpStatusCode.NotFound, ErrorResponse("usuario no encontrado"))
                    return@get
                }
                call.respond(mapOf("id" to user.first, "name" to user.second))
            }

            get("/v1/tasks") {
                val uid = call.principal<JWTPrincipal>()?.payload?.getClaim("uid")?.asLong()
                if (uid == null) {
                    call.respond(HttpStatusCode.Unauthorized, ErrorResponse("token invalido"))
                    return@get
                }

                val tasks = transaction {
                    Tasks.selectAll().where { Tasks.userId eq uid }
                        .map { TaskResponse(id = it[Tasks.id], title = it[Tasks.title], done = it[Tasks.done]) }
                }
                call.respond(tasks)
            }

            post("/v1/tasks") {
                val uid = call.principal<JWTPrincipal>()?.payload?.getClaim("uid")?.asLong()
                val body = call.receive<TaskRequest>()
                if (uid == null) {
                    call.respond(HttpStatusCode.Unauthorized, ErrorResponse("token invalido"))
                    return@post
                }
                if (body.title.isBlank()) {
                    call.respond(HttpStatusCode.BadRequest, ErrorResponse("title requerido"))
                    return@post
                }

                val inserted = transaction {
                    val id = Tasks.insert {
                        it[userId] = uid
                        it[title] = body.title.trim()
                        it[done] = false
                        it[createdAt] = Instant.now().epochSecond
                    }[Tasks.id]
                    TaskResponse(id = id, title = body.title.trim(), done = false)
                }
                call.respond(HttpStatusCode.Created, inserted)
            }

            patch("/v1/tasks/{id}") {
                val uid = call.principal<JWTPrincipal>()?.payload?.getClaim("uid")?.asLong()
                val idParam = call.parameters["id"]?.toLongOrNull()
                val body = call.receive<TaskUpdateRequest>()

                if (uid == null || idParam == null) {
                    call.respond(HttpStatusCode.BadRequest, ErrorResponse("id o token invalido"))
                    return@patch
                }

                val updated = transaction {
                    val existing = Tasks.selectAll().where { Tasks.id eq idParam }.singleOrNull()
                    if (existing == null || existing[Tasks.userId] != uid) {
                        null
                    } else {
                        Tasks.update({ Tasks.id eq idParam }) { it[done] = body.done }
                        Tasks.selectAll().where { Tasks.id eq idParam }.single().let {
                            TaskResponse(it[Tasks.id], it[Tasks.title], it[Tasks.done])
                        }
                    }
                }

                if (updated == null) {
                    call.respond(HttpStatusCode.NotFound, ErrorResponse("tarea no encontrada"))
                } else {
                    call.respond(updated)
                }
            }
        }

        post("/v1/jobs/push-notifications") {
            call.respond(
                HttpStatusCode.Accepted,
                mapOf("job_id" to UUID.randomUUID().toString(), "status" to "queued", "kind" to "push-notifications"),
            )
        }
    }
}
