export default function Card({ children, className = '', ...props }) {
  return (
    <div className={`bg-[rgba(255,255,255,0.04)] border border-[rgba(255,255,255,0.09)] rounded-[14px] p-4 ${className}`} {...props}>
      {children}
    </div>
  )
}
