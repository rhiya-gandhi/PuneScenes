import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth'
import { getAuth } from 'firebase/auth'
import { getFirebaseApp } from './firebaseApp'

const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: 'select_account' })

export async function getGoogleIdToken() {
  const result = await signInWithPopup(getAuth(getFirebaseApp()), googleProvider)
  return result.user.getIdToken()
}
