import { useAuth } from '@/features/auth/AuthProvider'
import { Button, Stack, Text, Title } from '@mantine/core'
import Link from 'next/link'
import React from 'react'

/** What signed-out visitors see on pages that belong to an account. */
const SignInPrompt = ({ title, body }: { title: string; body: string }) => {
	const { signIn } = useAuth()
	return (
		<Stack align="center" spacing="sm" py={96} px="md" ta="center">
			<Title order={1}>{title}</Title>
			<Text color="dimmed" maw={480}>
				{body}
			</Text>
			<div className="flex gap-3 mt-4">
				<Button onClick={signIn}>Sign in with Google</Button>
				<Button component={Link} href="/browse" variant="default">
					Browse movies
				</Button>
			</div>
		</Stack>
	)
}

export default SignInPrompt
