import { BaseApi } from '../../shared/infrastructure/base-api.js'
import { BaseEndpoint } from '../../shared/infrastructure/base-endpoint.js'

class IamApi extends BaseApi {
  #users

  constructor() {
    super()
    this.#users = new BaseEndpoint(this.http, '/users')
  }

  /**
   * POST /api/v1/tokens -> { id, email, username, token }
   * La contrasena se verifica en el servidor. 401 = credenciales invalidas.
   */
  login(email, password) {
    return this.http.post('/tokens', {
      email: email.trim().toLowerCase(),
      password
    })
  }

  /**
   * POST /api/v1/users (anonimo). No devuelve token: hay que iniciar sesion despues.
   * Sin pre-chequeo de duplicados, porque GET /users exige token;
   * el backend ya responde 409 si el email existe.
   */
  register(data) {
    const email = data.email.trim().toLowerCase()
    return this.#users.create({ ...data, email, role: 'USER' })
  }

  getProfile(id) {
    return this.#users.getById(id)
  }

  updateProfile(id, data) {
    return this.#users.patch(id, data)
  }

  requestPasswordReset(email) {
    return this.#users.getAll({ email })
  }
}

export const iamApi = new IamApi()