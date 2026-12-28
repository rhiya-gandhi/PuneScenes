from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .serializers import LoginTokenSerializer, LogoutSerializer, RegistrationSerializer, UserSerializer
from .google_authentication import authenticate_firebase_google_token


class RegistrationView(generics.CreateAPIView):
    serializer_class = RegistrationSerializer
    permission_classes = (AllowAny,)


class LoginView(TokenObtainPairView):
    serializer_class = LoginTokenSerializer
    permission_classes = (AllowAny,)


class GoogleAuthenticationView(APIView):
    permission_classes = (AllowAny,)
    throttle_classes = (ScopedRateThrottle,)
    throttle_scope = 'google_auth'

    def post(self, request):
        id_token = request.data.get('id_token')
        if not isinstance(id_token, str) or not id_token or len(id_token) > 10000:
            return Response({'detail': 'A valid Firebase ID token is required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user = authenticate_firebase_google_token(id_token)
        except ValueError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_401_UNAUTHORIZED)
        except RuntimeError:
            return Response({'detail': 'Google sign-in is not configured on the server.'}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        if not user.is_active:
            return Response({'detail': 'This account is inactive. Contact support.'}, status=status.HTTP_403_FORBIDDEN)

        refresh = LoginTokenSerializer.get_token(user)
        return Response({'refresh': str(refresh), 'access': str(refresh.access_token)})


class RefreshView(TokenRefreshView):
    permission_classes = (AllowAny,)


class CurrentUserView(generics.RetrieveAPIView):
    serializer_class = UserSerializer
    permission_classes = (IsAuthenticated,)

    def get_object(self):
        return self.request.user


class LogoutView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request):
        serializer = LogoutSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({'detail': 'Logged out successfully.'}, status=status.HTTP_205_RESET_CONTENT)
