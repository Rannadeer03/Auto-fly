import { Panel, PanelBody, PanelHeader, PanelTitle } from '@dronai/ui-kit'

export default function SupportPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Support</h1>
      <Panel>
        <PanelHeader>
          <PanelTitle>Contact</PanelTitle>
        </PanelHeader>
        <PanelBody className="flex flex-col gap-2 text-sm text-text-secondary">
          <p>Email support@dronai.example for help with your account, drones, or missions.</p>
          <p>Include your organization name and drone code (e.g. DRN-00081) for faster triage.</p>
        </PanelBody>
      </Panel>
    </div>
  )
}
