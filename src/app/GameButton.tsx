import { useNavigate } from 'react-router-dom';

type Props = {
  to: string;
  title: string;
  icon: string;
};

export function GameButton({ to, title, icon }: Props) {
  const navigate = useNavigate();

  return (
    <button onClick={() => navigate(to)} className="relative  flex flex-col rounded-xl bg-white p-6 tracking-tight text-orange-50 sm:rounded-[1.25rem]">
      <img className="w-[10vw] min-w-[120px] max-w-[200px]" src={icon} alt={title} />
      <span className="absolute top-[100%] left-0 right-0 pt-[3vh] text-center text-[1.4em]">{title}</span>
    </button>
  );
}
