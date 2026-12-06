import os
import sys
import argparse
from app import create_app, db
from app.models import User, Report, ReportUpdate, PoliceStation, CrimeCategory
from config import Config


def setup_cli():
    parser = argparse.ArgumentParser(description="CivicShield AI Management CLI")
    subparsers = parser.add_subparsers(dest="command")

    # create-admin
    admin_parser = subparsers.add_parser("create-admin", help="Create or update an administrator account safely")
    admin_parser.add_argument("--username", default=os.environ.get('ADMIN_USERNAME', 'admin'))
    admin_parser.add_argument("--email", default=os.environ.get('ADMIN_EMAIL', 'admin@civicshield.local'))
    admin_parser.add_argument("--password", default=os.environ.get('ADMIN_PASSWORD'))
    admin_parser.add_argument("--name", default=os.environ.get('ADMIN_FULL_NAME', 'System Administrator'))

    # create-officer
    officer_parser = subparsers.add_parser("create-officer", help="Create a police officer account")
    officer_parser.add_argument("--username", required=True)
    officer_parser.add_argument("--email", required=True)
    officer_parser.add_argument("--password", required=True)
    officer_parser.add_argument("--name", required=True)
    officer_parser.add_argument("--badge", default="TN-POL-042")
    officer_parser.add_argument("--station", default="Central Police Station")

    # seed-demo
    subparsers.add_parser("seed-demo", help="Seed representative demonstration complaints")

    # retrain-ai
    subparsers.add_parser("retrain-ai", help="Retrain AI complaint classifier model")

    # update-password (secure masked interactive CLI)
    pw_parser = subparsers.add_parser("update-password", help="Securely update password for an existing account via masked prompt")
    pw_parser.add_argument("--username", help="Username of the existing account to update")

    return parser


def cmd_create_admin(args):
    app = create_app()
    with app.app_context():
        username = args.username
        email = args.email
        password = args.password or os.environ.get('ADMIN_PASSWORD')
        name = args.name

        if not password:
            import getpass
            print(f"Creating administrator account '{username}'")
            password = getpass.getpass("Enter secure admin password: ")
            confirm = getpass.getpass("Confirm admin password: ")
            if password != confirm:
                print("Error: Passwords do not match.")
                sys.exit(1)

        user = User.query.filter((User.username == username) | (User.email == email)).first()
        if user:
            user.role = 'admin'
            user.is_admin = True
            user.is_active = True
            user.set_password(password)
            db.session.commit()
            print(f"Updated existing user '{user.username}' as Administrator.")
        else:
            user = User(
                username=username,
                email=email,
                full_name=name,
                role='admin',
                is_admin=True,
                is_active=True
            )
            user.set_password(password)
            db.session.add(user)
            db.session.commit()
            print(f"Created new Administrator '{user.username}' ({user.email}).")


def cmd_create_officer(args):
    app = create_app()
    with app.app_context():
        user = User.query.filter((User.username == args.username) | (User.email == args.email)).first()
        if user:
            user.role = 'officer'
            user.badge_number = args.badge
            user.police_station = args.station
            user.set_password(args.password)
            db.session.commit()
            print(f"Updated user '{user.username}' as Police Officer.")
        else:
            user = User(
                username=args.username,
                email=args.email,
                full_name=args.name,
                role='officer',
                badge_number=args.badge,
                police_station=args.station,
                is_admin=False,
                is_active=True
            )
            user.set_password(args.password)
            db.session.add(user)
            db.session.commit()
            print(f"Created Officer '{user.username}' ({user.badge_number}) at {user.police_station}.")


def cmd_update_password(args):
    import getpass
    from app.forms import validate_strong_password_rules
    from app.services.audit import log_audit

    app = create_app()
    with app.app_context():
        username = (args.username or '').strip()
        if not username:
            username = input("Enter existing account username: ").strip()

        if not username:
            print("Error: Username is required.")
            sys.exit(1)

        user = User.query.filter(User.username.ilike(username)).first()
        if not user:
            print(f"Error: Account '{username}' not found. No changes made.")
            sys.exit(1)

        print(f"\nAccount Verified:")
        print(f"  User ID  : {user.id}")
        print(f"  Username : {user.username}")
        print(f"  Full Name: {user.full_name}")
        print(f"  Role     : {user.role}")
        print(f"  Email    : {user.email}\n")

        confirm_identity = input(f"Confirm password update for '{user.username}' ({user.role})? [y/N]: ").strip().lower()
        if confirm_identity != 'y':
            print("Operation cancelled. Existing password preserved.")
            sys.exit(0)

        new_password = getpass.getpass("Enter new strong password (min 12 chars, mixed case, digit, symbol): ")
        confirm_password = getpass.getpass("Confirm new password: ")

        if new_password != confirm_password:
            print("Error: Password confirmation does not match.")
            sys.exit(1)

        errors = validate_strong_password_rules(new_password)
        if errors:
            print("Error: New password does not meet security requirements:")
            for err in errors:
                print(f"  - {err}")
            sys.exit(1)

        if user.check_password(new_password):
            print("Error: New password cannot be the same as the existing password.")
            sys.exit(1)

        user.set_password(new_password)
        user.rotate_session_token()
        db.session.commit()

        log_audit(
            action='CLI_PASSWORD_UPDATED',
            user_id=user.id,
            resource_type='user',
            resource_id=user.id,
            details=f"Password updated via secure CLI for account '{user.username}'; active sessions invalidated"
        )

        print(f"\nSuccess: Password updated securely for '{user.username}'. Active sessions have been invalidated.")


def cmd_retrain_ai():
    from app.ai.classifier import get_classifier
    clf = get_classifier()
    res = clf.train_and_save()
    print("Retrained AI Classifier:", res)


if __name__ == '__main__':
    parser = setup_cli()
    args = parser.parse_args()

    if args.command == 'create-admin':
        cmd_create_admin(args)
    elif args.command == 'create-officer':
        cmd_create_officer(args)
    elif args.command == 'retrain-ai':
        cmd_retrain_ai()
    elif args.command == 'update-password':
        cmd_update_password(args)
    else:
        parser.print_help()
