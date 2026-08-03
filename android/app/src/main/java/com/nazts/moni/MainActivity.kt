package com.nazts.moni

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.nazts.moni.ui.theme.MoniTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            MoniTheme {
                Surface(modifier = Modifier.fillMaxSize()) {
                    val vm: MoniViewModel = viewModel(factory = MoniViewModel.Factory)
                    MoniApp(vm)
                }
            }
        }
    }
}

@Composable
private fun MoniApp(vm: MoniViewModel) {
    val state by vm.state.collectAsState()

    if (state.token == null) {
        AuthScreen(
            loading = state.loading,
            error = state.error,
            onLogin = vm::login,
            onRegister = vm::register,
        )
    } else {
        TasksScreen(
            loading = state.loading,
            error = state.error,
            name = state.userName ?: "Usuario",
            tasks = state.tasks,
            onRefresh = vm::refresh,
            onCreate = vm::createTask,
            onToggle = vm::toggleTask,
            onLogout = vm::logout,
        )
    }
}

@Composable
private fun AuthScreen(
    loading: Boolean,
    error: String?,
    onLogin: (String, String) -> Unit,
    onRegister: (String, String, String) -> Unit,
) {
    var name by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var register by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(24.dp),
        verticalArrangement = Arrangement.Center,
    ) {
        Text("Moni", style = MaterialTheme.typography.headlineLarge)
        Spacer(Modifier.height(8.dp))
        Text("Controla tus finanzas con una app nativa", style = MaterialTheme.typography.bodyMedium)

        if (register) {
            Spacer(Modifier.height(16.dp))
            OutlinedTextField(name, { name = it }, label = { Text("Nombre") }, modifier = Modifier.fillMaxWidth())
        }

        Spacer(Modifier.height(12.dp))
        OutlinedTextField(email, { email = it }, label = { Text("Email") }, modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.height(12.dp))
        OutlinedTextField(
            password,
            { password = it },
            label = { Text("Password") },
            modifier = Modifier.fillMaxWidth(),
            visualTransformation = PasswordVisualTransformation(),
        )

        if (error != null) {
            Spacer(Modifier.height(12.dp))
            Text(error, color = MaterialTheme.colorScheme.error)
        }

        Spacer(Modifier.height(16.dp))
        Button(
            onClick = {
                if (register) onRegister(name, email, password) else onLogin(email, password)
            },
            enabled = !loading,
            modifier = Modifier.fillMaxWidth(),
        ) {
            Text(if (register) "Crear cuenta" else "Ingresar")
        }

        TextButton(onClick = { register = !register }, modifier = Modifier.align(Alignment.CenterHorizontally)) {
            Text(if (register) "Ya tengo cuenta" else "Quiero registrarme")
        }
    }
}

@Composable
private fun TasksScreen(
    loading: Boolean,
    error: String?,
    name: String,
    tasks: List<TaskItemUi>,
    onRefresh: () -> Unit,
    onCreate: (String) -> Unit,
    onToggle: (TaskItemUi) -> Unit,
    onLogout: () -> Unit,
) {
    var title by remember { mutableStateOf("") }

    Scaffold(
        topBar = {
            CenterAlignedTopAppBar(
                title = { Text("Moni · Hola $name") },
                actions = { TextButton(onClick = onLogout) { Text("Salir") } },
            )
        },
        floatingActionButton = {
            FloatingActionButton(onClick = onRefresh) { Text("↻") }
        },
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(16.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                OutlinedTextField(
                    value = title,
                    onValueChange = { title = it },
                    label = { Text("Nueva tarea") },
                    modifier = Modifier.weight(1f),
                )
                Spacer(Modifier.width(8.dp))
                Button(onClick = {
                    if (title.isNotBlank()) {
                        onCreate(title.trim())
                        title = ""
                    }
                }) { Text("Agregar") }
            }

            if (loading) {
                Spacer(Modifier.height(12.dp))
                LinearProgressIndicator(modifier = Modifier.fillMaxWidth())
            }

            if (error != null) {
                Spacer(Modifier.height(12.dp))
                Text(error, color = MaterialTheme.colorScheme.error)
            }

            Spacer(Modifier.height(12.dp))
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                items(tasks) { task ->
                    ElevatedCard(onClick = { onToggle(task) }, modifier = Modifier.fillMaxWidth()) {
                        Row(
                            Modifier
                                .fillMaxWidth()
                                .padding(14.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Checkbox(checked = task.done, onCheckedChange = { onToggle(task) })
                            Spacer(Modifier.width(10.dp))
                            Column {
                                Text(task.title, style = MaterialTheme.typography.titleMedium)
                                Text(
                                    if (task.done) "Completada" else "Pendiente",
                                    style = MaterialTheme.typography.bodySmall,
                                )
                            }
                        }
                    }
                }
            }
        }
    }
}
