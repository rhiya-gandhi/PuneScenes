from django.urls import path

from .views import CurrentUserView, GoogleAuthenticationView, LoginView, LogoutView, RefreshView, RegistrationView

app_name = 'accounts'

urlpatterns = [
    path('register/', RegistrationView.as_view(), name='register'),
    path('login/', LoginView.as_view(), name='login'),
    path('google/', GoogleAuthenticationView.as_view(), name='google-authentication'),
    path('token/refresh/', RefreshView.as_view(), name='token-refresh'),
    path('me/', CurrentUserView.as_view(), name='current-user'),
    path('logout/', LogoutView.as_view(), name='logout'),
]
