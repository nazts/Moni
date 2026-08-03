package com.nazts.moni

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.nazts.moni.data.ApiClient
import com.nazts.moni.domain.AuthRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class TaskItemUi(val id: Long, val title: String, val done: Boolean)

data class MoniState(
    val loading: Boolean = false,
    val token: String? = null,
    val userName: String? = null,
    val tasks: List<TaskItemUi> = emptyList(),
    val error: String? = null,
)

class MoniViewModel(private val repo: AuthRepository) : ViewModel() {
    private val _state = MutableStateFlow(MoniState())
    val state: StateFlow<MoniState> = _state

    fun login(email: String, password: String) = submit {
        val result = repo.login(email, password)
        _state.update {
            it.copy(token = result.token, userName = result.name, error = null)
        }
        refresh()
    }

    fun register(name: String, email: String, password: String) = submit {
        val result = repo.register(name, email, password)
        _state.update {
            it.copy(token = result.token, userName = result.name, error = null)
        }
        refresh()
    }

    fun refresh() = submit {
        val token = state.value.token ?: return@submit
        val items = repo.tasks(token).map { TaskItemUi(it.id, it.title, it.done) }
        _state.update { it.copy(tasks = items) }
    }

    fun createTask(title: String) = submit {
        val token = state.value.token ?: return@submit
        repo.createTask(token, title)
        refresh()
    }

    fun toggleTask(task: TaskItemUi) = submit {
        val token = state.value.token ?: return@submit
        repo.updateTask(token, task.id, !task.done)
        refresh()
    }

    fun logout() {
        _state.value = MoniState()
    }

    private fun submit(block: suspend () -> Unit) {
        viewModelScope.launch {
            _state.update { it.copy(loading = true, error = null) }
            runCatching { block() }
                .onFailure { ex -> _state.update { it.copy(error = ex.message ?: "Error inesperado") } }
            _state.update { it.copy(loading = false) }
        }
    }

    companion object {
        val Factory = object : ViewModelProvider.Factory {
            @Suppress("UNCHECKED_CAST")
            override fun <T : ViewModel> create(modelClass: Class<T>): T {
                val api = ApiClient.create()
                return MoniViewModel(AuthRepository(api)) as T
            }
        }
    }
}
