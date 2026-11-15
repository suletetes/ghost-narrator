type PlayerProps = { src: string; extra: Record<string, string> };

export function TrackedPlayer({ src }: { src: string }) {
  return (
    <video src={src} controls>
      <track kind="descriptions" src="clip.vtt" srcLang="en" label="Descriptions" />
    </video>
  );
}

export function UntrackedPlayer({ src }: { src: string }) {
  return <video src={src} controls />;
}

export function SpreadPlayer(props: PlayerProps) {
  return <video {...props.extra} src={props.src} controls />;
}
