"use client";

import type { ReactNode } from "react";

import { buttonVariants } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";
import { XIcon } from "lucide-react";

type RenderArgs = { isMobile: boolean };

export function ResponsiveModal(args: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Shown above the body and announced as the modal's description. */
  description?: string;
  desktopContentClassName?: string;
  desktopFooterClassName?: string;
  mobileContentClassName?: string;
  mobileFooterClassName?: string;
  renderBody?: (args: RenderArgs) => ReactNode;
  renderFooter?: (args: RenderArgs) => ReactNode;
  /** Wraps body and footer in a form, so Enter submits; the footer's primary button is type="submit". */
  onSubmit?: () => void;
}) {
  const {
    open,
    onOpenChange,
    title,
    description,
    desktopContentClassName,
    desktopFooterClassName,
    mobileContentClassName,
    mobileFooterClassName,
    renderBody,
    renderFooter,
    onSubmit,
  } = args;

  const isMobile = useIsMobile();
  // Radix points aria-describedby at its own Description, so clear it without one.
  const describedBy = description ? {} : { "aria-describedby": undefined };

  // display: contents keeps the form out of the dialog's layout.
  const withForm = (children: ReactNode) =>
    onSubmit ? (
      <form
        className="contents"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
      >
        {children}
      </form>
    ) : (
      children
    );

  if (isMobile) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent
          {...describedBy}
          className={cn(
            "data-[vaul-drawer-direction=bottom]:max-h-[92dvh]",
            mobileContentClassName,
          )}
        >
          <div className="flex min-h-0 flex-col">
            <DrawerHeader className="shrink-0 p-3 pb-2">
              <div className="flex items-start justify-between gap-2">
                <DrawerTitle>{title}</DrawerTitle>
                <DrawerClose
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "icon-sm" }),
                  )}
                >
                  <XIcon />
                  <span className="sr-only">Close</span>
                </DrawerClose>
              </div>
            </DrawerHeader>

            {withForm(
              <>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
                  {description && (
                    <DrawerDescription className="text-sm">
                      {description}
                    </DrawerDescription>
                  )}
                  {renderBody?.({ isMobile })}
                </div>

                {renderFooter && (
                  <DrawerFooter
                    className={cn(
                      "shrink-0 border-t p-3",
                      mobileFooterClassName,
                    )}
                  >
                    {renderFooter({ isMobile })}
                  </DrawerFooter>
                )}
              </>,
            )}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        {...describedBy}
        className={cn(
          "max-h-[calc(100dvh-2rem)] grid-rows-[auto_minmax(0,1fr)_auto]",
          desktopContentClassName,
        )}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        {withForm(
          <>
            <div className="-m-1 grid min-h-0 gap-4 overflow-y-auto overscroll-contain p-1 empty:hidden">
              {description && (
                <DialogDescription className="text-sm">
                  {description}
                </DialogDescription>
              )}
              {renderBody?.({ isMobile })}
            </div>

            {renderFooter && (
              <DialogFooter className={desktopFooterClassName}>
                {renderFooter({ isMobile })}
              </DialogFooter>
            )}
          </>,
        )}
      </DialogContent>
    </Dialog>
  );
}
