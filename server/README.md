# ZayroFinder Server

Django 4+ backend API for ZayroFinder.

## Structure

```
server/
├── config/                 # Django project settings
│   ├── settings/
│   │   ├── base.py
│   │   ├── development.py
│   │   └── production.py
│   ├── urls.py
│   ├── wsgi.py
│   └── asgi.py
├── shared/                 # Shared utilities
│   ├── authentication.py
│   ├── permissions.py
│   ├── throttling.py
│   ├── validators.py
│   ├── exceptions.py
│   └── google_maps.py
└── apps/                   # Django apps
    ├── user_core/          # User panel functionality
    │   ├── models.py
    │   ├── serializers.py
    │   ├── views/
    │   ├── consumers/
    │   └── migrations/
    └── superadmin_core/    # SuperAdmin panel functionality
        ├── models.py
        ├── serializers.py
        ├── views/
        ├── consumers/
        ├── management/commands/
        └── migrations/
```

## Development

```bash
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```
