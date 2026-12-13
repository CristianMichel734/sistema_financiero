
from getpass import getpass

from app.database.connection import SessionLocal
from app.models.usuario import Usuario
from app.security.password import hash_password


def main():
    db = SessionLocal()

    try:
        correo = input("Correo del administrador: ").strip()

        admin = db.query(Usuario).filter(
            Usuario.correo == correo,
            Usuario.rol == "ADMIN"
        ).first()

        if not admin:
            print("No se encontró un administrador con ese correo.")
            return

        nueva_password = getpass("Nueva contraseña: ")
        confirmar_password = getpass("Confirma la contraseña: ")

        if len(nueva_password) < 12:
            print("La contraseña debe tener al menos 12 caracteres.")
            return

        if nueva_password != confirmar_password:
            print("Las contraseñas no coinciden.")
            return

        admin.password_hash = hash_password(nueva_password)

        db.commit()

        print("\nContraseña del administrador restablecida correctamente.")

    except Exception as e:
        db.rollback()
        print(f"Error: {e}")

    finally:
        db.close()


if __name__ == "__main__":
    main()
