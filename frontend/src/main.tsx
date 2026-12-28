import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { followDevice } from './lib/mode'
import { createAppRouter } from './routes'
import { Entrance } from './sign-in/entrance'
import { SignInGate } from './sign-in/SignInGate'
import './theme.css'

followDevice()

const entrance = new Entrance(createAppRouter)
void entrance.start()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SignInGate entrance={entrance} />
  </StrictMode>,
)
