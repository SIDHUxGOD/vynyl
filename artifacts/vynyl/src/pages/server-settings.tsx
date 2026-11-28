import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { getServerUrl, setServerUrl } from "@/lib/server-config";
import { setApiBaseUrl } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Check, Globe } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function ServerSettings() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [url, setUrl] = useState(getServerUrl());
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    setServerUrl(url);
    setApiBaseUrl(url);
    setSaved(true);
    toast({ title: "Server URL saved", description: "App will use this URL for all API requests." });
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <Button
            variant="ghost"
            size="sm"
            className="w-fit mb-2"
            onClick={() => navigate("/")}
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
          <CardTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5" />
            Server Settings
          </CardTitle>
          <CardDescription>
            Enter the URL of your Vynyl API server. This is where your music data and streaming come from.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-1 block">Server URL</label>
            <input
              type="text"
              placeholder="https://your-server.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-input bg-background text-sm"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Include http:// or https://. Leave empty for local development.
            </p>
          </div>
          <Button onClick={handleSave} className="w-full">
            {saved ? (
              <>
                <Check className="w-4 h-4 mr-2" />
                Saved!
              </>
            ) : (
              "Save & Connect"
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
