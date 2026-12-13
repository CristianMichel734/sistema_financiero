
from getpass import getpass

from app.database.connection import SessionLocal
from app.models.usuario import Usuario
from app.security.password import hash_password


db = SessionLocal()

try:
    if db.query(Usuario).filter(Usuario.rol == "ADMIN").first():
        print("Ya existe un administrador.")
    else:
        numero_socio = input("Numero de socio: ").strip()
        nombre = input("Nombre completo: ").strip()
        correo = input("Correo: ").strip().lower()
        password = getpass("Contraseña: ")
        confirmar = getpass("Confirmar contraseña: ")

        if not all([numero_socio, nombre, correo, password]):
            raise ValueError("Todos los campos son obligatorios.")

        if password != confirmar:
            raise ValueError("Las contraseñas no coinciden.")

        if len(password) < 12:
            raise ValueError("La contraseña debe tener al menos 12 caracteres.")

        if db.query(Usuario).filter(
            (Usuario.correo == correo) |
            (Usuario.numero_socio == numero_socio)
        ).first():
            raise ValueError("El correo o numero de socio ya existe.")

        admin = Usuario(
            numero_socio=numero_socio,
            nombre_completo=nombre,
            correo=correo,
            password_hash=hash_password(password),
            rol="ADMIN",
            activo=True
        )

        db.add(admin)
        db.commit()

        print("Administrador creado correctamente.")

except Exception as error:
    db.rollback()
    print("Error:", error)

finally:
    db.close()