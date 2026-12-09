package app.vaniala.hundred

import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

class ValidatorsTest {
    @Test
    fun email() {
        assertNull(Validators.email(" ana@exemplo.com "))
        assertEquals("Digite um e-mail válido.", Validators.email("ana@exemplo"))
    }

    @Test
    fun register() {
        assertNull(Validators.register("Ana", "ana@exemplo.com", "12345678", "12345678"))
        assertEquals("Digite seu nome.", Validators.register(" ", "ana@exemplo.com", "12345678", "12345678"))
        assertEquals("As senhas não são iguais.", Validators.register("Ana", "ana@exemplo.com", "12345678", "87654321"))
        assertEquals("A senha precisa de pelo menos 8 caracteres.", Validators.register("Ana", "ana@exemplo.com", "123", "123"))
    }
}
