# Especificación de Seguridad Firestore - HYMKOORA

## 1. Invariantes de Datos (Phase 0)
1. **Aislamiento de PII**: El documento `/users/{userId}` solo puede ser leído (`get`), creado (`create`), actualizado (`update`) o eliminado (`delete`) por su propietario autenticado (`request.auth.uid == userId`), o leído por administradores verificados para gestión de usuarios.
2. **RBAC Admin Verificado**: Solo usuarios con correo verificado (`request.auth.token.email_verified == true && request.auth.token.email == 'haytam.ahrouch6@gmail.com'`) o presentes en `/admins/{request.auth.uid}` (con `email_verified == true`) pueden gestionar `/admins`, `/news`, `/admin_teams`, `/admin_leagues` y `/site_content`.
3. **Anti-Spoofing de Correo**: Todo chequeo basado en `request.auth.token.email` exige `request.auth.token.email_verified == true`.
4. **Esquema Estricto y Anti-Campos Fantasma**: Todas las colecciones validan `keys().hasAll(...)` y `keys().hasOnly(...)` en `isValid[Entity]()`, junto con `affectedKeys().hasOnly(...)` en cada rama de `update`.
5. **Integridad Temporal e Inmutabilidad**: `createdAt` (inmutable), `uid` / `authorUid` y `updatedAt == request.time` se verifican en servidor.
6. **Zero O(n) List Queries**: Las reglas `allow list` evalúan únicamente `resource.data` o `isBootstrappedAdmin()` (sin `get()` ni `exists()` dentro de `list`).
7. **Master Gate en Dispositivos Push**: Los registros `/users/{userId}/pushDevices/{deviceId}` exigen existencia del documento padre `/users/{userId}`, propiedad exclusiva (`isOwner(userId)`), límites estrictos de longitud en tokens/endpoints y validación de `platform`.

## 2. "Dirty Dozen" Payloads (Pruebas Adversariales)
1. Lectura de `/users/otroUid` por usuario estándar -> `PERMISSION_DENIED`.
2. Enumeración `list /users` por usuario estándar -> `PERMISSION_DENIED`.
3. Suplantación en `create /users/uidA` con `{ uid: "uidB" }` -> `PERMISSION_DENIED`.
4. ID de documento inválido (`/news/bad$id..123`) -> `PERMISSION_DENIED`.
5. Escalada de privilegios escribiendo `/admins/miUid` sin ser admin verificado -> `PERMISSION_DENIED`.
6. Spoof de email admin con `email_verified: false` -> `PERMISSION_DENIED`.
7. Publicación de noticia no autorizada (`create /news/n1` por usuario estándar) -> `PERMISSION_DENIED`.
8. Lectura de noticia en borrador (`published: false`) por usuario anónimo -> `PERMISSION_DENIED`.
9. Campo fantasma en actualización (`update /news/n1` con `ghostField: true`) -> `PERMISSION_DENIED`.
10. Manipulación de `createdAt` distinto a `request.time` -> `PERMISSION_DENIED`.
11. Sobrecarga de texto (`title` > 160 chars, `content` > 4000 chars o `endpoint` > 1024 chars) -> `PERMISSION_DENIED`.
12. Escritura sin autenticación (`request.auth == null`) o registro push en `/users/otroUid/pushDevices/dev1` -> `PERMISSION_DENIED`.
13. Creación o modificación de `/custom_tournaments/{tournamentId}` o `/matches/{matchId}` por usuario estándar -> `PERMISSION_DENIED`.
14. Lectura de torneo personalizado o partido oculto (`publicVisible: false`) por usuario anónimo o no administrador -> `PERMISSION_DENIED`.
15. Partido con goles negativos (`homeGoals < 0`), goles > 99 o mismo equipo local y visitante -> `PERMISSION_DENIED`.
16. Lectura o escritura en `/users/otroUid/saved_tables/t1` o `/matches/m1` por un usuario distinto al propietario -> `PERMISSION_DENIED`.
17. Creación o modificación en `/community_posts/{postId}` por usuario sin `email_verified == true`, con `uid` suplantado, `message` > 800 chars, o borrado por usuario distinto al autor (no admin) -> `PERMISSION_DENIED`.

