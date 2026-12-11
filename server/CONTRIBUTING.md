# Server Contributing Guide

## Code Style

- Follow PEP 8
- Use type hints
- Write docstrings for public functions
- Run black and isort before committing

## Testing

```bash
python manage.py test
```

## Migrations

```bash
python manage.py makemigrations
python manage.py migrate
```
