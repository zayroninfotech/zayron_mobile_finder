# # User Core Views Package
# Re-export views from the main views.py module

# Use lazy loading to avoid circular import
from importlib import import_module
import sys

# Import the main views module
_views = import_module('apps.user_core.views')

# Re-export all public names from the main views module
for _name in dir(_views):
    if not _name.startswith('_'):
        globals()[_name] = getattr(_views, _name)

__all__ = [name for name in dir(_views) if not name.startswith('_')]